// Leitura publica dos certificados (usada por principal.html).
// Escrita fica em js/admin.js, exclusiva do painel autenticado.

// Retorna null em caso de erro (ex: tabela ainda nao criada), para a pagina
// manter os certificados fixos do HTML em vez de mostrar a secao vazia.
async function fetchCertificates() {
  const { data, error } = await window.sb
    .from('certificates')
    .select('*')
    .eq('published', true)
    .order('display_order', { ascending: true });

  if (error) {
    console.error('Erro ao carregar certificados:', error);
    return null;
  }
  return data || [];
}

function subscribeToCertificateChanges(onChange) {
  return window.sb
    .channel('certificates-public-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'certificates' }, onChange)
    .subscribe();
}
