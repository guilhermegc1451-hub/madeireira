// Endereços e códigos públicos. Nenhuma chave secreta fica neste arquivo.
import type { App } from './tipos.js';

export const VEIO_URL = 'https://zydsillskjuaarfxvmxv.supabase.co';
// Login do QG (endereço e chave públicos, os mesmos que já estão no index.html).
export const STUDIO_URL = 'https://hrduunebujvfuxqhcygs.supabase.co';
export const STUDIO_CHAVE_PUBLICA = 'sb_publishable_Hy0Soo-L0sH1ALRAh86PHA_FesnYfSq';
export const BRINCAZ_URL = 'https://loatbbwhpcrrcygwzkvp.supabase.co';

// Contas do próprio dono que não estão no login de administrador. Ficam fora da lista e dos números.
export const CONTAS_DO_DONO = ['ea7b8bb0-ba4a-4bce-81b6-722c7c4c2a1f']; // BRINCAZ: brinquedos

// A conta Stripe é a mesma para tudo: é por estes códigos que cada venda vai para o app certo.
export const PRODUTO_MENSAL: Record<string, App> = {
  prod_VqF6N26EkUjzW0: 'veio',
  prod_VqcClW2ZIJ2lcU: 'brincaz', // Completo
  prod_VriTx6XzX4QOIf: 'brincaz', // Essencial
};
export const LINKS_VITALICIO: Record<App, string[]> = { // quando o preço mudar, somar o link novo e manter os antigos
  veio: ['plink_1Upu0II8U0H9b25BoKqtgUwV', 'plink_1UoYcpI8U0H9b25BI0a288MB'],
  brincaz: ['plink_1UpoRrI8U0H9b25B1kKJLgVb', 'plink_1UouyYI8U0H9b25BY7VSqXuJ'],
};

// Conta de anúncios da Meta (o número é público; a chave fica na Vercel) e o dia em que os apps começaram.
export const META_CONTA = '1157906286644481';
export const META_DESDE = '2026-12-19';
