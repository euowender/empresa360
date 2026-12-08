import { DEMO_2FA_NOTICE, DEMO_BANNER_TEXT, isDemoMode } from '../demo/demoMode.js';

/** Faixa discreta exibida em todas as telas do modo de demonstração. */
export function DemoBanner() {
  if (!isDemoMode()) return null;
  return (
    <div className="demo-banner" role="note">
      <strong>{DEMO_BANNER_TEXT}</strong>
      <span> Explore à vontade: criar, editar e excluir funciona nesta sessão, sem backend.</span>
    </div>
  );
}

/** Aviso honesto nas telas de 2FA: na demonstração não há segurança real. */
export function Demo2faNotice() {
  if (!isDemoMode()) return null;
  return (
    <div className="alert alert-warning" role="note">
      <strong>{DEMO_2FA_NOTICE}:</strong> digite qualquer código de 6 dígitos (ex.: 123456). O QR code e a
      chave exibidos são fictícios e não protegem conta alguma — na versão real, o código vem do aplicativo
      autenticador.
    </div>
  );
}
