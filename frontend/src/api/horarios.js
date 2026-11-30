// Camada de acesso aos dados: uma função para cada endpoint do backend.
// As telas só chamam estas funções; não sabem nada sobre fetch ou URLs.
import { requisitar } from "./http";

export const login = (email, senha) =>
  requisitar("/api/login", { metodo: "POST", corpo: { email, senha }, semAuth: true });

export const registrar = (dados) => requisitar("/api/registro", { metodo: "POST", corpo: dados, semAuth: true });
export const getMe = () => requisitar("/api/me");

export const listarUsuarios = () => requisitar("/api/usuarios");
export const atualizarUsuario = (id, dados) => requisitar(`/api/usuarios/${id}`, { metodo: "PATCH", corpo: dados });

export const getPeriodos = () => requisitar("/api/periodos");
export const getIndicadores = (params) => requisitar("/api/indicadores", { params });

export const getDocentes = (params) => requisitar("/api/docentes", { params });
export const getDocentePorId = (id, params) => requisitar(`/api/docentes/${id}`, { params });
export const criarReducao = (docenteId, dados) =>
  requisitar(`/api/docentes/${docenteId}/reducoes`, { metodo: "POST", corpo: dados });
export const removerReducao = (id) => requisitar(`/api/reducoes/${id}`, { metodo: "DELETE" });

export const getGrade = (params) => requisitar("/api/grade", { params });
export const getInconsistencias = (params) => requisitar("/api/inconsistencias", { params });
export const gerarRelatorio = (corpo) => requisitar("/api/relatorios", { metodo: "POST", corpo });

export const getImportacaoStatus = () => requisitar("/api/importacao/status");
export const executarImportacao = () => requisitar("/api/importacao", { metodo: "POST", corpo: {} });
