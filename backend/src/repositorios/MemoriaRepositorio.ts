// Implementação em memória do repositório. Usada nos testes automatizados
// (rodam rápido e sem precisar de MongoDB).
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

export class MemoriaRepositorio implements Repositorio {
  private proximoId = 1;
  private usuarios: UsuarioDoc[] = [];
  private docentes: DocenteDoc[] = [];
  private turmas: TurmaDoc[] = [];
  private inconsistencias: InconsistenciaDoc[] = [];
  private importacoes: ImportacaoDoc[] = [];

  private novoId(): string {
    return String(this.proximoId++);
  }

  // ----- usuários -----
  async criarUsuario(dados: Omit<UsuarioDoc, 'id' | 'criadoEm'>): Promise<UsuarioDoc> {
    if (this.usuarios.some((u) => u.email === dados.email)) {
      throw new ErroRepositorio('EMAIL_DUPLICADO', 'E-mail já cadastrado.');
    }
    const usuario: UsuarioDoc = { ...dados, id: this.novoId(), criadoEm: new Date().toISOString() };
    this.usuarios.push(usuario);
    return { ...usuario };
  }

  async buscarUsuarioPorEmail(email: string): Promise<UsuarioDoc | null> {
    const u = this.usuarios.find((x) => x.email === email);
    return u ? { ...u } : null;
  }

  async buscarUsuarioPorId(id: string): Promise<UsuarioDoc | null> {
    const u = this.usuarios.find((x) => x.id === id);
    return u ? { ...u } : null;
  }

  async listarUsuarios(): Promise<UsuarioDoc[]> {
    return this.usuarios.map((u) => ({ ...u }));
  }

  async atualizarUsuario(
    id: string,
    mudancas: Partial<Pick<UsuarioDoc, 'status' | 'perfil' | 'docenteId'>>,
  ): Promise<UsuarioDoc | null> {
    const u = this.usuarios.find((x) => x.id === id);
    if (!u) return null;
    Object.assign(u, mudancas);
    return { ...u };
  }

  async contarAdministradoresAtivosExceto(id: string): Promise<number> {
    return this.usuarios.filter((u) => u.perfil === 'comissao' && u.status === 'ativo' && u.id !== id).length;
  }

  async contarUsuarios(): Promise<number> {
    return this.usuarios.length;
  }

  // ----- docentes -----
  private copiarDocente(d: DocenteDoc): DocenteDoc {
    return { ...d, reducoes: d.reducoes.map((r) => ({ ...r })) };
  }

  async listarDocentes(): Promise<DocenteDoc[]> {
    return this.docentes.map((d) => this.copiarDocente(d)).sort(porNome);
  }

  async buscarDocente(id: string): Promise<DocenteDoc | null> {
    const d = this.docentes.find((x) => x.id === id);
    return d ? this.copiarDocente(d) : null;
  }

  async garantirDocentes(nomes: string[], opcoes: { ativo?: boolean } = {}): Promise<Map<string, string>> {
    const mapa = new Map<string, string>();
    for (const nome of nomes) {
      let d = this.docentes.find((x) => x.nome === nome);
      if (!d) {
        d = { id: this.novoId(), nome, email: null, ativo: opcoes.ativo ?? true, reducoes: [] };
        this.docentes.push(d);
      }
      mapa.set(nome, d.id);
    }
    return mapa;
  }

  async atualizarDocente(id: string, mudancas: { ativo?: boolean; email?: string | null }): Promise<DocenteDoc | null> {
    const d = this.docentes.find((x) => x.id === id);
    if (!d) return null;
    if (mudancas.ativo !== undefined) d.ativo = mudancas.ativo;
    if (mudancas.email !== undefined) d.email = mudancas.email;
    return this.copiarDocente(d);
  }

  async adicionarReducao(docenteId: string, dados: Omit<ReducaoDoc, 'id'>): Promise<ReducaoDoc | null> {
    const d = this.docentes.find((x) => x.id === docenteId);
    if (!d) return null;
    const reducao: ReducaoDoc = { ...dados, id: this.novoId() };
    d.reducoes.push(reducao);
    return { ...reducao };
  }

  async removerReducao(reducaoId: string): Promise<boolean> {
    for (const d of this.docentes) {
      const i = d.reducoes.findIndex((r) => r.id === reducaoId);
      if (i >= 0) {
        d.reducoes.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  // ----- turmas -----
  async anosDisponiveis(): Promise<number[]> {
    return [...new Set(this.turmas.map((t) => t.ano))].sort((a, b) => a - b);
  }

  async listarTurmasDoAno(ano: number): Promise<TurmaDoc[]> {
    return this.turmas
      .filter((t) => t.ano === ano)
      .map((t) => ({ ...t, docenteIds: [...t.docenteIds], aulas: t.aulas.map((a) => ({ ...a })) }));
  }

  async substituirTurmas(periodos: { ano: number; semestre: number }[], novas: NovaTurma[]): Promise<void> {
    this.turmas = this.turmas.filter((t) => !periodos.some((p) => p.ano === t.ano && p.semestre === t.semestre));
    for (const n of novas) {
      this.turmas.push({ ...n, id: this.novoId(), docenteIds: [...n.docenteIds], aulas: n.aulas.map((a) => ({ ...a })) });
    }
  }

  // ----- inconsistências -----
  async substituirInconsistencias(novas: NovaInconsistencia[]): Promise<void> {
    const agora = new Date().toISOString();
    this.inconsistencias = novas.map((n) => ({ ...n, id: this.novoId(), detectadaEm: agora, resolvida: false }));
  }

  async listarInconsistenciasDoAno(ano: number): Promise<InconsistenciaDoc[]> {
    return this.inconsistencias.filter((i) => i.ano === ano && !i.resolvida).map((i) => ({ ...i }));
  }

  // ----- importações -----
  async iniciarImportacao(fonte: string): Promise<string> {
    const importacao: ImportacaoDoc = {
      id: this.novoId(),
      iniciadaEm: new Date().toISOString(),
      finalizadaEm: null,
      status: 'em_andamento',
      fonte,
      registrosLidos: 0,
      mensagemErro: null,
    };
    this.importacoes.push(importacao);
    return importacao.id;
  }

  async finalizarImportacao(
    id: string,
    dados: { status: 'sucesso' | 'erro'; registrosLidos?: number; mensagemErro?: string },
  ): Promise<void> {
    const i = this.importacoes.find((x) => x.id === id);
    if (!i) return;
    i.status = dados.status;
    i.finalizadaEm = new Date().toISOString();
    i.registrosLidos = dados.registrosLidos ?? 0;
    i.mensagemErro = dados.mensagemErro ?? null;
  }

  async listarImportacoes(limite: number): Promise<ImportacaoDoc[]> {
    return [...this.importacoes].reverse().slice(0, limite).map((i) => ({ ...i }));
  }

  async contagens(): Promise<{ docentes: number; turmas: number }> {
    return { docentes: this.docentes.length, turmas: this.turmas.length };
  }
}
