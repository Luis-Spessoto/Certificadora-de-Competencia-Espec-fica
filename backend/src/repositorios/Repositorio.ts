// Contrato de acesso aos dados. O restante do sistema só conhece esta interface;
// quem a implementa de verdade é o MongoRepositorio (MongoDB). O MemoriaRepositorio
// existe para os testes automatizados rodarem sem banco.
import type {
  DocenteDoc,
  ImportacaoDoc,
  InconsistenciaDoc,
  NovaInconsistencia,
  NovaTurma,
  ReducaoDoc,
  StatusImportacao,
  TurmaDoc,
  UsuarioDoc,
} from '../tipos.js';

export class ErroRepositorio extends Error {
  codigo: 'EMAIL_DUPLICADO';
  constructor(codigo: 'EMAIL_DUPLICADO', mensagem: string) {
    super(mensagem);
    this.name = 'ErroRepositorio';
    this.codigo = codigo;
  }
}

export interface Repositorio {
  // ----- usuários -----
  criarUsuario(dados: Omit<UsuarioDoc, 'id' | 'criadoEm'>): Promise<UsuarioDoc>;
  buscarUsuarioPorEmail(email: string): Promise<UsuarioDoc | null>;
  buscarUsuarioPorId(id: string): Promise<UsuarioDoc | null>;
  listarUsuarios(): Promise<UsuarioDoc[]>;
  atualizarUsuario(
    id: string,
    mudancas: Partial<Pick<UsuarioDoc, 'status' | 'perfil' | 'docenteId'>>,
  ): Promise<UsuarioDoc | null>;
  contarAdministradoresAtivosExceto(id: string): Promise<number>;
  contarUsuarios(): Promise<number>;

  // ----- docentes (com as reduções de carga embutidas) -----
  listarDocentes(): Promise<DocenteDoc[]>;
  buscarDocente(id: string): Promise<DocenteDoc | null>;
  /** Cria os docentes que ainda não existem (pelo nome) e devolve nome -> id. Não altera os existentes. */
  garantirDocentes(nomes: string[], opcoes?: { ativo?: boolean }): Promise<Map<string, string>>;
  atualizarDocente(id: string, mudancas: { ativo?: boolean; email?: string | null }): Promise<DocenteDoc | null>;
  adicionarReducao(docenteId: string, dados: Omit<ReducaoDoc, 'id'>): Promise<ReducaoDoc | null>;
  removerReducao(reducaoId: string): Promise<boolean>;

  // ----- turmas (com as aulas embutidas) -----
  anosDisponiveis(): Promise<number[]>;
  listarTurmasDoAno(ano: number): Promise<TurmaDoc[]>;
  /** Troca as turmas dos períodos informados pelas novas (importar duas vezes não duplica). */
  substituirTurmas(periodos: { ano: number; semestre: number }[], novas: NovaTurma[]): Promise<void>;

  // ----- inconsistências -----
  substituirInconsistencias(novas: NovaInconsistencia[]): Promise<void>;
  listarInconsistenciasDoAno(ano: number): Promise<InconsistenciaDoc[]>;

  // ----- importações -----
  iniciarImportacao(fonte: string): Promise<string>;
  finalizarImportacao(
    id: string,
    dados: { status: Exclude<StatusImportacao, 'em_andamento'>; registrosLidos?: number; mensagemErro?: string },
  ): Promise<void>;
  /** Mais recentes primeiro. */
  listarImportacoes(limite: number): Promise<ImportacaoDoc[]>;
  contagens(): Promise<{ docentes: number; turmas: number }>;
}

export const porNome = <T extends { nome: string }>(a: T, b: T): number => a.nome.localeCompare(b.nome, 'pt-BR');
