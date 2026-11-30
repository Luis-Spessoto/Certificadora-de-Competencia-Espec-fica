import Sidebar from "./Sidebar";

// Tela interna do sistema: menu lateral à esquerda e o conteúdo à direita.
export default function LayoutComMenu({ children }) {
  return (
    <div className="app">
      <Sidebar />
      <main>{children}</main>
    </div>
  );
}
