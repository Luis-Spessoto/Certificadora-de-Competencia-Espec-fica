// Implementação do repositório com MongoDB (via Mongoose).
//
// Modelagem (uma coleção para cada tipo de documento):
//   usuarios        conta de acesso (cargo, status de aprovação, vínculo opcional com docente)
//   docentes        docente + suas reduções de carga EMBUTIDAS (andam sempre juntas)
//   turmas          turma + suas aulas EMBUTIDAS; os docentes são referências (ids)
//   inconsistencias conflitos e cargas fora da meta detectados
//   importacoes     histórico das leituras da planilha
import mongoose from 'mongoose';
import type {
  DocenteDoc,
  ImportacaoDoc,
  InconsistenciaDoc,
  NovaInconsistencia,
  NovaTurma,
  ReducaoDoc,
  TurmaDoc,
  UsuarioDoc,
} from '../tipos.js';
import { ErroRepositorio, porNome, type Repositorio } from './Repositorio.js';

// O mongoose é um pacote CommonJS: importamos o padrão e pegamos Schema e Types dele (funciona em qualquer ambiente).
const { Schema, Types } = mongoose;

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Os documentos são convertidos para tipos fortes (UsuarioDoc, TurmaDoc...) logo na saída de cada método,
// por isso os modelos do Mongoose podem ter tipo solto aqui.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;

// ---------- Esquemas ----------
const ReducaoSchema = new Schema({
  tipo: { type: String, enum: ['pos_graduacao', 'cargo_gestao', 'outro'], required: true },
  aulasReduzidas: { type: Number, required: true, min: 0.1 },
  inicio: { type: String, default: null },
  fim: { type: String, default: null },
  observacao: { type: String, default: null },
});

const DocenteSchema = new Schema({
  nome: { type: String, required: true, unique: true, trim: true },
  email: { type: String, default: null },
  ativo: { type: Boolean, default: true },
  reducoes: { type: [ReducaoSchema], default: [] },
});

const UsuarioSchema = new Schema({
  nome: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  senhaHash: { type: String, required: true },
  perfil: { type: String, enum: ['comissao', 'chefia', 'docente'], required: true },
  status: { type: String, enum: ['pendente', 'ativo', 'recusado'], default: 'pendente' },
  docenteId: { type: Schema.Types.ObjectId, ref: 'Docente', default: null },
  criadoEm: { type: Date, default: Date.now },
});

const AulaSchema = new Schema(
  {
    dia: { type: String, enum: DIAS, required: true },
    horaInicio: { type: String, required: true },
    horaFim: { type: String, required: true },
    qtdAulas: { type: Number, required: true, min: 0.1 },
    sala: { type: String, default: null },
  },
  { _id: false },
);

const TurmaSchema = new Schema({
  disciplinaCodigo: { type: String, required: true },
  disciplinaNome: { type: String, required: true },
  codigoTurma: { type: String, required: true },
  ano: { type: Number, required: true },
  semestre: { type: Number, enum: [1, 2], required: true },
  docenteIds: [{ type: Schema.Types.ObjectId, ref: 'Docente' }],
  aulas: { type: [AulaSchema], default: [] },
  importacaoId: { type: Schema.Types.ObjectId, default: null }, // permite trocar as turmas sem perder as antigas se algo falhar
});
TurmaSchema.index({ ano: 1, semestre: 1 });

const InconsistenciaSchema = new Schema({
  tipo: { type: String, required: true },
  severidade: { type: String, enum: ['alta', 'media', 'baixa'], required: true },
  descricao: { type: String, required: true },
  ano: { type: Number, required: true },
  semestre: { type: Number, default: null },
  docenteId: { type: Schema.Types.ObjectId, ref: 'Docente', default: null },
  sala: { type: String, default: null },
  ordem: { type: Number, default: 0 },
  detectadaEm: { type: Date, default: Date.now },
  resolvida: { type: Boolean, default: false },
});
InconsistenciaSchema.index({ ano: 1 });

const ImportacaoSchema = new Schema({
  iniciadaEm: { type: Date, default: Date.now },
  finalizadaEm: { type: Date, default: null },
  status: { type: String, enum: ['em_andamento', 'sucesso', 'erro'], default: 'em_andamento' },
  fonte: { type: String, default: '' },
  registrosLidos: { type: Number, default: 0 },
  mensagemErro: { type: String, default: null },
});

const Usuario = mongoose.model<Qualquer>('Usuario', UsuarioSchema, 'usuarios');
const Docente = mongoose.model<Qualquer>('Docente', DocenteSchema, 'docentes');
const Turma = mongoose.model<Qualquer>('Turma', TurmaSchema, 'turmas');
const Inconsistencia = mongoose.model<Qualquer>('Inconsistencia', InconsistenciaSchema, 'inconsistencias');
const Importacao = mongoose.model<Qualquer>('Importacao', ImportacaoSchema, 'importacoes');

// ---------- Conexão ----------
export async function conectarMongo(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Cria os índices (inclusive os "unique" de e-mail e nome de docente) antes de usar.
  await Promise.all(mongoose.modelNames().map((nome: string) => mongoose.model(nome).init()));
}

export async function desconectarMongo(): Promise<void> {
  await mongoose.disconnect();
}

// ---------- Conversões: documento do Mongo -> tipos do sistema ----------
const idValido = (id: string): boolean => /^[a-f0-9]{24}$/i.test(id);
const texto = (valor: unknown): string => String(valor);
const iso = (data: unknown): string => new Date(data as string | number | Date).toISOString();
const ehDuplicado = (erro: unknown): boolean => (erro as { code?: number } | null)?.code === 11000;

/* eslint-disable @typescript-eslint/no-explicit-any */
function paraUsuario(d: any): UsuarioDoc {
  return {
    id: texto(d._id),
    nome: d.nome,
    email: d.email,
    senhaHash: d.senhaHash,
    perfil: d.perfil,
    status: d.status,
    docenteId: d.docenteId ? texto(d.docenteId) : null,
    criadoEm: iso(d.criadoEm),
  };
}

function paraReducao(r: any): ReducaoDoc {
  return {
    id: texto(r._id),
    tipo: r.tipo,
    aulasReduzidas: r.aulasReduzidas,
    inicio: r.inicio ?? null,
    fim: r.fim ?? null,
    observacao: r.observacao ?? null,
  };
}

function paraDocente(d: any): DocenteDoc {
  return {
    id: texto(d._id),
    nome: d.nome,
    email: d.email ?? null,
    ativo: Boolean(d.ativo),
    reducoes: (d.reducoes ?? []).map(paraReducao),
  };
}

function paraTurma(t: any): TurmaDoc {
  return {
    id: texto(t._id),
    disciplinaCodigo: t.disciplinaCodigo,
    disciplinaNome: t.disciplinaNome,
    codigoTurma: t.codigoTurma,
    ano: t.ano,
    semestre: t.semestre,
    docenteIds: (t.docenteIds ?? []).map(texto),
    aulas: (t.aulas ?? []).map((a: any) => ({
      dia: a.dia,
      horaInicio: a.horaInicio,
      horaFim: a.horaFim,
      qtdAulas: a.qtdAulas,
      sala: a.sala ?? null,
    })),
  };
}

function paraInconsistencia(i: any): InconsistenciaDoc {
  return {
    id: texto(i._id),
    tipo: i.tipo,
    severidade: i.severidade,
    descricao: i.descricao,
    ano: i.ano,
    semestre: i.semestre ?? null,
    docenteId: i.docenteId ? texto(i.docenteId) : null,
    sala: i.sala ?? null,
    detectadaEm: iso(i.detectadaEm),
    resolvida: Boolean(i.resolvida),
  };
}

function paraImportacao(i: any): ImportacaoDoc {
  return {
    id: texto(i._id),
    iniciadaEm: iso(i.iniciadaEm),
    finalizadaEm: i.finalizadaEm ? iso(i.finalizadaEm) : null,
    status: i.status,
    fonte: i.fonte ?? '',
    registrosLidos: i.registrosLidos ?? 0,
    mensagemErro: i.mensagemErro ?? null,
  };
}

// ---------- Repositório ----------
export class MongoRepositorio implements Repositorio {
  /** Apaga tudo. Usado apenas nos testes de integração com um banco de teste. */
  async limpar(): Promise<void> {
    await Promise.all([Usuario, Docente, Turma, Inconsistencia, Importacao].map((m) => m.deleteMany({})));
  }

  // ----- usuários -----
  async criarUsuario(dados: Omit<UsuarioDoc, 'id' | 'criadoEm'>): Promise<UsuarioDoc> {
    try {
      const criado = await Usuario.create({ ...dados, docenteId: dados.docenteId ?? null });
      return paraUsuario(criado.toObject());
    } catch (erro) {
      if (ehDuplicado(erro)) throw new ErroRepositorio('EMAIL_DUPLICADO', 'E-mail já cadastrado.');
      throw erro;
    }
  }

  async buscarUsuarioPorEmail(email: string): Promise<UsuarioDoc | null> {
    const d = await Usuario.findOne({ email }).lean();
    return d ? paraUsuario(d) : null;
  }

  async buscarUsuarioPorId(id: string): Promise<UsuarioDoc | null> {
    if (!idValido(id)) return null;
    const d = await Usuario.findById(id).lean();
    return d ? paraUsuario(d) : null;
  }

  async listarUsuarios(): Promise<UsuarioDoc[]> {
    return (await Usuario.find().lean()).map(paraUsuario);
  }

  async atualizarUsuario(
    id: string,
    mudancas: Partial<Pick<UsuarioDoc, 'status' | 'perfil' | 'docenteId'>>,
  ): Promise<UsuarioDoc | null> {
    if (!idValido(id)) return null;
    const d = await Usuario.findByIdAndUpdate(id, { $set: mudancas }, { new: true }).lean();
    return d ? paraUsuario(d) : null;
  }

  async contarAdministradoresAtivosExceto(id: string): Promise<number> {
    const filtro: Record<string, unknown> = { perfil: 'comissao', status: 'ativo' };
    if (idValido(id)) filtro._id = { $ne: new Types.ObjectId(id) };
    return Usuario.countDocuments(filtro as never);
  }

  async contarUsuarios(): Promise<number> {
    return Usuario.countDocuments();
  }

  // ----- docentes -----
  async listarDocentes(): Promise<DocenteDoc[]> {
    return (await Docente.find().lean()).map(paraDocente).sort(porNome);
  }

  async buscarDocente(id: string): Promise<DocenteDoc | null> {
    if (!idValido(id)) return null;
    const d = await Docente.findById(id).lean();
    return d ? paraDocente(d) : null;
  }

  async garantirDocentes(nomes: string[], opcoes: { ativo?: boolean } = {}): Promise<Map<string, string>> {
    const mapa = new Map<string, string>();
    // Um por vez: evita corrida entre dois "upserts" do mesmo nome (índice único).
    for (const nome of new Set(nomes)) {
      const d = await Docente.findOneAndUpdate(
        { nome },
        { $setOnInsert: { ativo: opcoes.ativo ?? true } }, // email e reducoes recebem o valor padrão do esquema
        { upsert: true, new: true, lean: true },
      );
      if (!d) throw new Error(`Não foi possível criar o docente ${nome}.`);
      mapa.set(nome, texto((d as any)._id));
    }
    return mapa;
  }

  async atualizarDocente(id: string, mudancas: { ativo?: boolean; email?: string | null }): Promise<DocenteDoc | null> {
    if (!idValido(id)) return null;
    const d = await Docente.findByIdAndUpdate(id, { $set: mudancas }, { new: true }).lean();
    return d ? paraDocente(d) : null;
  }

  async adicionarReducao(docenteId: string, dados: Omit<ReducaoDoc, 'id'>): Promise<ReducaoDoc | null> {
    if (!idValido(docenteId)) return null;
    const d: any = await Docente.findByIdAndUpdate(
      docenteId,
      { $push: { reducoes: dados } },
      { new: true, runValidators: true },
    ).lean();
    if (!d) return null;
    return paraReducao(d.reducoes[d.reducoes.length - 1]);
  }

  async removerReducao(reducaoId: string): Promise<boolean> {
    if (!idValido(reducaoId)) return false;
    const oid = new Types.ObjectId(reducaoId);
    const r = await Docente.updateOne({ 'reducoes._id': oid }, { $pull: { reducoes: { _id: oid } } });
    return r.modifiedCount > 0;
  }

  // ----- turmas -----
  async anosDisponiveis(): Promise<number[]> {
    const anos: number[] = await Turma.distinct('ano');
    return anos.map(Number).sort((a, b) => a - b);
  }

  async listarTurmasDoAno(ano: number): Promise<TurmaDoc[]> {
    return (await Turma.find({ ano }).sort({ _id: 1 }).lean()).map(paraTurma);
  }

  // Primeiro grava as turmas novas (marcadas com um "importacaoId"); só depois apaga as antigas
  // dos mesmos períodos. Se a gravação falhar, as antigas continuam intactas.
  // (Transações do MongoDB exigem replica set; esta ordem dá a mesma segurança sem isso.)
  async substituirTurmas(periodos: { ano: number; semestre: number }[], novas: NovaTurma[]): Promise<void> {
    const importacaoId = new Types.ObjectId();
    try {
      if (novas.length > 0) await Turma.insertMany(novas.map((t) => ({ ...t, importacaoId })));
    } catch (erro) {
      await Turma.deleteMany({ importacaoId });
      throw erro;
    }
    if (periodos.length > 0) {
      await Turma.deleteMany({
        $or: periodos.map((p) => ({ ano: p.ano, semestre: p.semestre })),
        importacaoId: { $ne: importacaoId },
      });
    }
  }

  // ----- inconsistências -----
  async substituirInconsistencias(novas: NovaInconsistencia[]): Promise<void> {
    await Inconsistencia.deleteMany({});
    if (novas.length > 0) await Inconsistencia.insertMany(novas.map((n, ordem) => ({ ...n, ordem })));
  }

  async listarInconsistenciasDoAno(ano: number): Promise<InconsistenciaDoc[]> {
    return (await Inconsistencia.find({ ano, resolvida: false }).sort({ ordem: 1 }).lean()).map(paraInconsistencia);
  }

  // ----- importações -----
  async iniciarImportacao(fonte: string): Promise<string> {
    const criada = await Importacao.create({ fonte, status: 'em_andamento' });
    return texto(criada._id);
  }

  async finalizarImportacao(
    id: string,
    dados: { status: 'sucesso' | 'erro'; registrosLidos?: number; mensagemErro?: string },
  ): Promise<void> {
    if (!idValido(id)) return;
    await Importacao.updateOne(
      { _id: new Types.ObjectId(id) },
      {
        $set: {
          status: dados.status,
          finalizadaEm: new Date(),
          registrosLidos: dados.registrosLidos ?? 0,
          mensagemErro: dados.mensagemErro ?? null,
        },
      },
    );
  }

  async listarImportacoes(limite: number): Promise<ImportacaoDoc[]> {
    return (await Importacao.find().sort({ _id: -1 }).limit(limite).lean()).map(paraImportacao);
  }

  async contagens(): Promise<{ docentes: number; turmas: number }> {
    const [docentes, turmas] = await Promise.all([Docente.countDocuments(), Turma.countDocuments()]);
    return { docentes, turmas };
  }
}
