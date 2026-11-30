// Cargos e o que cada um pode fazer. Para mudar uma permissão, altere só esta tabela:
// o front-end recebe a lista de permissões do usuário pela API (no login e em /api/me).
import type { Perfil, Permissao, UsuarioDoc, UsuarioPublico } from '../tipos.js';

export const CARGOS: Record<Perfil, { rotulo: string }> = {
  comissao: { rotulo: 'Administrador / Comissão de Horários DACOM' },
  chefia: { rotulo: 'Chefia do DACOM' },
  docente: { rotulo: 'Docente' },
};

export const PERMISSOES: Record<Perfil, Permissao[]> = {
  // Gerencia tudo: importa a planilha, edita reduções e aprova novos usuários.
  comissao: [
    'painel',
    'docentes',
    'docente_detalhe',
    'grade',
    'inconsistencias',
    'relatorio',
    'importacao',
    'importar',
    'editar_docentes',
    'editar_reducoes',
    'usuarios',
  ],
  // Acompanha todos os dados (somente leitura).
  chefia: ['painel', 'docentes', 'docente_detalhe', 'grade', 'inconsistencias', 'relatorio'],
  // Vê a grade geral e a própria carga horária.
  docente: ['grade', 'meu_horario'],
};

export const ehPerfil = (valor: unknown): valor is Perfil => typeof valor === 'string' && Object.hasOwn(CARGOS, valor);

export const pode = (perfil: Perfil | string, permissao: Permissao): boolean =>
  ehPerfil(perfil) && PERMISSOES[perfil].includes(permissao);

export function montarUsuario(u: UsuarioDoc): UsuarioPublico {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    perfil: u.perfil,
    cargo: CARGOS[u.perfil].rotulo,
    docenteId: u.docenteId,
    permissoes: PERMISSOES[u.perfil],
  };
}
