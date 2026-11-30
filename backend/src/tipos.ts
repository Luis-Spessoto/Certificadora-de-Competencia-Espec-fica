// Tipos usados em todo o backend.

export type Perfil = 'comissao' | 'chefia' | 'docente';
export type StatusUsuario = 'pendente' | 'ativo' | 'recusado';
export type TipoReducao = 'pos_graduacao' | 'cargo_gestao' | 'outro';
export type Dia = 'Seg' | 'Ter' | 'Qua' | 'Qui' | 'Sex' | 'Sáb';
export type StatusCarga = 'abaixo' | 'dentro' | 'acima';
export type Severidade = 'alta' | 'media' | 'baixa';
export type TipoInconsistencia = 'conflito_horario' | 'conflito_sala' | 'carga_abaixo' | 'carga_acima';
export type StatusImportacao = 'em_andamento' | 'sucesso' | 'erro';

export type Permissao =
  | 'painel'
  | 'docentes'
  | 'docente_detalhe'
  | 'meu_horario'
  | 'grade'
  | 'inconsistencias'
  | 'relatorio'
  | 'importacao'
  | 'importar'
  | 'editar_docentes'
  | 'editar_reducoes'
  | 'usuarios';

// ---- Documentos (o formato dos dados guardados; no MongoDB, uma coleção para cada um) ----
export interface UsuarioDoc {
  id: string;
  nome: string;
  email: string;
  senhaHash: string;
  perfil: Perfil;
  status: StatusUsuario;
  docenteId: string | null;
  criadoEm: string;
}

export interface ReducaoDoc {
  id: string;
  tipo: TipoReducao;
  aulasReduzidas: number;
  inicio: string | null;
  fim: string | null;
  observacao: string | null;
}

// As reduções de carga ficam DENTRO do documento do docente (dados que sempre andam juntos).
export interface DocenteDoc {
  id: string;
  nome: string;
  email: string | null;
  ativo: boolean;
  reducoes: ReducaoDoc[];
}

export interface AulaDoc {
  dia: Dia;
  horaInicio: string;
  horaFim: string;
  qtdAulas: number; // número de aulas de 50 minutos do bloco
  sala: string | null;
}

// As aulas ficam DENTRO da turma; os docentes são referências (ids) a documentos de docente.
export interface TurmaDoc {
  id: string;
  disciplinaCodigo: string;
  disciplinaNome: string;
  codigoTurma: string;
  ano: number;
  semestre: number;
  docenteIds: string[];
  aulas: AulaDoc[];
}
export type NovaTurma = Omit<TurmaDoc, 'id'>;

export interface InconsistenciaDoc {
  id: string;
  tipo: TipoInconsistencia;
  severidade: Severidade;
  descricao: string;
  ano: number;
  semestre: number | null;
  docenteId: string | null;
  sala: string | null;
  detectadaEm: string;
  resolvida: boolean;
}
export type NovaInconsistencia = Omit<InconsistenciaDoc, 'id' | 'detectadaEm' | 'resolvida'>;

export interface ImportacaoDoc {
  id: string;
  iniciadaEm: string;
  finalizadaEm: string | null;
  status: StatusImportacao;
  fonte: string;
  registrosLidos: number;
  mensagemErro: string | null;
}

// Usuário como é enviado ao front-end (nunca inclui a senha).
export interface UsuarioPublico {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  cargo: string;
  docenteId: string | null;
  permissoes: Permissao[];
}

export interface Config {
  raiz: string;
  porta: number;
  mongoUri: string;
  segredoJwt: string;
  origemFront: string;
  planilhaCsvUrl: string;
  planilhaCsvArquivo: string;
  senhaSeed: string;
}
