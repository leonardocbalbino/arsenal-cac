export type CategoriaCac = 'ATIRADOR' | 'CACADOR' | 'COLECIONADOR';
export type CategoriaArma = 'PERMITIDA' | 'RESTRITA';
export type TipoDocumento =
  | 'CR'
  | 'CRAF'
  | 'GUIA_TRAFEGO'
  | 'ATESTADO_SANIDADE'
  | 'EXAME_PSICOLOGICO'
  | 'COMPROVANTE_RESIDENCIA'
  | 'TITULO_FILIACAO'
  | 'OUTRO';
export type EntidadeAlvo = 'PERFIL' | 'ARMA' | 'CLUBE';
export type Role = 'USER' | 'ADMIN';

export interface Usuario {
  id: string;
  email: string;
  nome: string;
  crNumero: string | null;
  crValidade: string | null;
  categoriaCac: CategoriaCac | null;
  fotoUrl: string | null;
  role: Role;
  metaHabitualidade: number | null;
  plano?: Plano;
  proAte?: string | null;
  dataNascimento?: string | null;
  origemPro?: 'ADMIN' | 'ASSINATURA' | 'CORTESIA' | null;
  receberMarketing?: boolean;
  alertasEmail?: boolean;
}

export type Plano = 'PRO' | 'GRATIS';

export interface AssinaturaStatus {
  plano: Plano;
  proAte: string | null;
  precos: { MENSAL: number; ANUAL: number };
  pagamentosDisponiveis: boolean;
  assinatura: { status: string; ciclo: string | null; proximoVencimento: string | null; cobrancaPendenteUrl: string | null } | null;
}

export interface RelatorioMunicao {
  calibres: { calibre: string; comprado: number; usado: number; saldo: number; gasto: number; custoPorDisparo: number | null }[];
  armas: { arma: string; calibre: string; disparos: number }[];
  meses: { mes: string; disparos: number; gasto: number }[];
  totalGasto: number;
  totalDisparos: number;
}

export interface Arma {
  id: string;
  usuarioId: string;
  marca: string;
  modelo: string;
  calibre: string;
  numeroSerie: string;
  categoria: CategoriaArma;
  crafNumero: string | null;
  crafValidade: string | null;
  fotoUrl: string | null;
  ativa: boolean;
  criadoEm: string;
}

export interface Clube {
  id: string;
  nome: string;
  cbte: string | null;
  cidade: string | null;
  uf: string | null;
}

export interface Filiacao {
  id: string;
  usuarioId: string;
  clubeId: string;
  clube: Clube;
  numeroSocio: string | null;
  dataFiliacao: string | null;
  dataValidade: string | null;
  ativa: boolean;
}

export interface Documento {
  id: string;
  usuarioId: string;
  tipo: TipoDocumento;
  numero: string | null;
  entidadeAlvo: EntidadeAlvo;
  armaId: string | null;
  arma?: Arma | null;
  clubeId: string | null;
  clube?: Clube | null;
  dataEmissao: string | null;
  dataValidade: string | null;
  arquivoUrl: string | null;
  observacoes: string | null;
}

export interface SessaoTreino {
  id: string;
  usuarioId: string;
  clubeId: string | null;
  clube?: Clube | null;
  data: string;
  municaoGastaQtd: number | null;
  comprovanteUrl: string | null;
  observacoes: string | null;
  armas: { arma: Arma }[];
}

export interface StatusHabitualidade {
  categoria: CategoriaCac;
  periodoMeses: number;
  minimoSessoesExigido: number;
  sessoesNoPeriodo: number;
  emDia: boolean;
  faltam: number;
  inicioPeriodo: string;
  ultimaSessaoEm: string | null;
  // Regra parametrizada no admin (ausentes em servidores antigos).
  fimPeriodo?: string;
  minimoPadrao?: number;
  metaPropria?: boolean;
  base?: string;
  baseUsada?: string;
  descricaoPeriodo?: string;
  regraDescricao?: string;
  aviso?: string | null;
}

export interface Municao {
  id: string;
  usuarioId: string;
  armaId: string | null;
  arma?: Arma | null;
  calibre: string;
  tipoMovimento: 'COMPRA' | 'USO';
  quantidade: number;
  valor?: number | null;
  lote: string | null;
  data: string;
  notaFiscalUrl: string | null;
  observacoes: string | null;
}

export interface Alerta {
  id: string;
  documentoId: string;
  documento: Documento;
  diasAntecedencia: number;
  ativo: boolean;
}

export interface Dashboard {
  totalArmas: number;
  totalDocumentos: number;
  documentosProximosVencimento: Documento[];
  primeirosPassos?: PrimeirosPassos;
}

export interface SerieSemanal {
  semana: string;
  total: number;
}

export interface AdminStats {
  geradoEm: string;
  totalUsuarios: number;
  usuariosPro?: number;
  planos?: {
    pagantes: number;
    mensal: number;
    anual: number;
    cortesias: number;
    cortesiasVencendo30Dias: number;
    mrr: number;
    conversao: number;
    noLimiteGratis: number;
  };
  funil?: { etapa: string; total: number }[];
  inativos30Dias?: number;
  habitualidade?: { regraDescricao: string; avaliados: number; emDia: number; atrasados: number; semBase: number };
  totalArmas: number;
  totalDocumentos: number;
  totalSessoesTreino: number;
  novosUsuarios30Dias: number;
  ativos7Dias: number;
  ativos30Dias: number;
  documentosVencidos: number;
  documentosVencendo30Dias: number;
  sessoes30Dias: number;
  municaoUsada30Dias: number;
  cadastrosPorSemana: SerieSemanal[];
  sessoesPorSemana: SerieSemanal[];
  usuariosPorPlataforma: { plataforma: string; total: number }[];
  usuariosPorCategoria: { categoria: string; total: number }[];
  armasPorModelo: { marca: string; modelo: string; total: number }[];
  armasPorCalibre: { calibre: string; total: number }[];
  documentosPorTipo: { tipo: string; total: number }[];
}

export interface AdminUsuario {
  id: string;
  nome: string;
  email: string;
  categoriaCac: string | null;
  role: "USER" | "ADMIN";
  criadoEm: string;
  ultimoAcessoEm: string | null;
  ultimaPlataforma: string | null;
  totalArmas: number;
  totalDocumentos: number;
  totalSessoes: number;
  origemPro?: OrigemPro;
  proAte?: string | null;
  cortesiaAte?: string | null;
  assinaturaCiclo?: string | null;
}

export type OrigemPro = 'ADMIN' | 'ASSINATURA' | 'CORTESIA' | null;
export type FiltroPlano = 'ASSINATURA' | 'CORTESIA' | 'GRATIS' | 'ADMIN';

export interface AdminUsuarioDetalhe {
  id: string;
  nome: string;
  email: string;
  role: Role;
  crNumero: string | null;
  crValidade: string | null;
  categoriaCac: CategoriaCac | null;
  dataNascimento: string | null;
  metaHabitualidade: number | null;
  criadoEm: string;
  ultimoAcessoEm: string | null;
  ultimaPlataforma: string | null;
  proAte: string | null;
  cortesiaAte: string | null;
  cortesiaMotivo: string | null;
  cortesiaConcedidaEm: string | null;
  cortesiaSemPrazo: boolean;
  assinaturaCiclo: string | null;
  origemPro: OrigemPro;
  temAssinatura: boolean;
  assinatura: AssinaturaStatus['assinatura'];
  armas: { id: string; marca: string; modelo: string; calibre: string; categoria: CategoriaArma; crafValidade: string | null; ativa: boolean; criadoEm: string }[];
  documentos: { id: string; tipo: TipoDocumento; entidadeAlvo: EntidadeAlvo; dataValidade: string | null; temArquivo: boolean; arma: { marca: string; modelo: string } | null }[];
  filiacoes: { clube: string; ativa: boolean; dataValidade: string | null }[];
  totalSessoes: number;
  sessoesRecentes: { id: string; data: string; municaoGastaQtd: number | null; clube: string | null; temComprovante: boolean }[];
  municao: { calibre: string; saldo: number }[];
  alertasAtivos: number;
  habitualidade: StatusHabitualidade;
}

export interface AdminUsuariosPage {
  total: number;
  pagina: number;
  porPagina: number;
  itens: AdminUsuario[];
}

export interface PrimeirosPassos {
  clube: boolean;
  cr: boolean;
  arma: boolean;
  guia: boolean;
  treino: boolean;
}
