import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import Alertas from "./pages/Alertas";
import Dashboard from "./pages/Dashboard";
import DocenteDetalhe from "./pages/DocenteDetalhe";
import Docentes from "./pages/Docentes";
import GradeHorarios from "./pages/GradeHorarios";
import ImportacaoDados from "./pages/ImportacaoDados";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import MeuHorario from "./pages/MeuHorario";
import Registro from "./pages/Registro";
import Relatorios from "./pages/Relatorios";
import Usuarios from "./pages/Usuarios";

// Cada tela interna indica a permissão que exige (as permissões de cada cargo
// vêm do backend). Sem login, o usuário é mandado para /login.
export default function App() {
  return (
    <Routes>
      {/* Páginas públicas — sem menu lateral */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />

      {/* Páginas internas — exigem login e a permissão do cargo */}
      <Route path="/painel" element={<ProtectedRoute permissao="painel"><Dashboard /></ProtectedRoute>} />
      <Route path="/docentes" element={<ProtectedRoute permissao="docentes"><Docentes /></ProtectedRoute>} />
      <Route path="/docentes/:id" element={<ProtectedRoute permissao="docente_detalhe"><DocenteDetalhe /></ProtectedRoute>} />
      <Route path="/meu-horario" element={<ProtectedRoute permissao="meu_horario"><MeuHorario /></ProtectedRoute>} />
      <Route path="/grade" element={<ProtectedRoute permissao="grade"><GradeHorarios /></ProtectedRoute>} />
      <Route path="/inconsistencias" element={<ProtectedRoute permissao="inconsistencias"><Alertas /></ProtectedRoute>} />
      <Route path="/relatorio" element={<ProtectedRoute permissao="relatorio"><Relatorios /></ProtectedRoute>} />
      <Route path="/importacao" element={<ProtectedRoute permissao="importacao"><ImportacaoDados /></ProtectedRoute>} />
      <Route path="/usuarios" element={<ProtectedRoute permissao="usuarios"><Usuarios /></ProtectedRoute>} />
    </Routes>
  );
}
