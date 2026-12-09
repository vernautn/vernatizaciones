// Si un error de la Graph API de Meta dice que el permiso ya no vale (código
// 190: token vencido, cambiado o revocado). La web marca la cuenta como
// desconectada cuando el Historial llega con `cuentaVencida`.
const permisoDeMetaVencido = (error) => {
  if (!error) return false;
  const texto = typeof error === 'string' ? error : [error.message, error.description, JSON.stringify(error.cause ?? '')].join(' ');
  return /"code":\s*190\b|\(#190\)|OAuthException|Error validating access token|Invalid OAuth access token|Session has been invalidated/i.test(texto);
};
