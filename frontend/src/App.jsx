import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext.jsx';
import { ThemeProvider } from './components/Theme.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { Layout } from './components/Layout.jsx';
import { ProtectedRoute } from './components/ProtectedRoute.jsx';
import { Login } from './pages/Login.jsx';
import { Cadastro } from './pages/Cadastro.jsx';
import { Configurar2fa } from './pages/Configurar2fa.jsx';
import { Verificar2fa } from './pages/Verificar2fa.jsx';
import { Dashboard } from './pages/Dashboard.jsx';
import { Clientes, Fornecedores } from './pages/Pessoas.jsx';
import { ProdutoMovimentacoes, Produtos } from './pages/Produtos.jsx';
import { PedidoDetalhe, PedidoNovo, Pedidos } from './pages/Pedidos.jsx';
import { CompraDetalhe, CompraNova, Compras } from './pages/Compras.jsx';
import { Financeiro } from './pages/Financeiro.jsx';
import { Relatorios } from './pages/Relatorios.jsx';
import { Auditoria, Usuarios } from './pages/Admin.jsx';

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/configurar-2fa" element={<Configurar2fa />} />
        <Route path="/verificar-2fa" element={<Verificar2fa />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="fornecedores" element={<Fornecedores />} />
          <Route path="produtos" element={<Produtos />} />
          <Route path="produtos/:id/movimentacoes" element={<ProdutoMovimentacoes />} />
          <Route path="pedidos" element={<Pedidos />} />
          <Route path="pedidos/novo" element={<PedidoNovo />} />
          <Route path="pedidos/:id" element={<PedidoDetalhe />} />
          <Route path="compras" element={<Compras />} />
          <Route path="compras/nova" element={<CompraNova />} />
          <Route path="compras/:id" element={<CompraDetalhe />} />
          <Route
            path="financeiro"
            element={
              <ProtectedRoute roles={['ADMIN', 'FINANCEIRO']}>
                <Financeiro />
              </ProtectedRoute>
            }
          />
          <Route path="relatorios" element={<Relatorios />} />
          <Route
            path="usuarios"
            element={
              <ProtectedRoute roles={['ADMIN']}>
                <Usuarios />
              </ProtectedRoute>
            }
          />
          <Route
            path="auditoria"
            element={
              <ProtectedRoute roles={['ADMIN']}>
                <Auditoria />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
