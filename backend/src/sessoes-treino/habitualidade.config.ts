/**
 * Regra de habitualidade (treinos exigidos para manter o CR). A norma do
 * Exército muda com frequência, então tudo aqui é parametrizado no painel
 * admin (Configuração `habitualidade.*`): quantas sessões, a duração do
 * período e a partir de quando ele é contado. O usuário ainda pode cadastrar
 * a própria meta (perfil → metaHabitualidade), que substitui só o mínimo.
 */

/** De onde o período começa a contar. */
export const BASES = ['ANO_CIVIL', 'DATA_FIXA', 'NASCIMENTO', 'CR', 'CRAF', 'ULTIMOS_MESES'] as const;
export type BasePeriodo = (typeof BASES)[number];

export interface RegraHabitualidade {
  minimo: number;
  periodoMeses: number;
  base: BasePeriodo;
  /** AAAA-MM-DD. Usada quando base = DATA_FIXA: os períodos se repetem a cada `periodoMeses` a partir dela. */
  dataFixa: string | null;
}

export const REGRA_PADRAO: RegraHabitualidade = { minimo: 8, periodoMeses: 12, base: 'ANO_CIVIL', dataFixa: null };

/** Datas do usuário que podem servir de início do período. */
export interface AncorasUsuario {
  dataNascimento?: Date | null;
  crValidade?: Date | null;
  crafValidade?: Date | null;
}

export interface Periodo {
  inicio: Date;
  /** Exclusivo: o período vale até o dia anterior. */
  fim: Date;
  /** Base efetivamente usada (cai para ANO_CIVIL se faltar a data do usuário). */
  baseUsada: BasePeriodo;
  /** A data que a regra pede não está cadastrada (ex.: sem data de nascimento). */
  faltaDado: boolean;
  descricao: string;
}

export function metaHabitualidade(usuario: { metaHabitualidade: number | null }, regra: RegraHabitualidade): number {
  return usuario.metaHabitualidade ?? regra.minimo;
}

function diaUtc(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Soma meses mantendo o dia (31 jan + 1 mês = 28/29 fev; 29 fev em ano comum = 28 fev). */
export function somarMeses(base: Date, meses: number): Date {
  const totalMeses = base.getUTCFullYear() * 12 + base.getUTCMonth() + meses;
  const ano = Math.floor(totalMeses / 12);
  const mes = totalMeses - ano * 12;
  const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ano, mes, Math.min(base.getUTCDate(), ultimoDia)));
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const diaMes = (d: Date) => `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;

function rotuloPeriodo(meses: number) {
  if (meses === 12) return 'ano';
  if (meses % 12 === 0) return `${meses / 12} anos`;
  return meses === 1 ? 'mês' : `${meses} meses`;
}

export function descreverRegra(regra: RegraHabitualidade): string {
  const n = `${regra.minimo} sessões`;
  const p = rotuloPeriodo(regra.periodoMeses);
  switch (regra.base) {
    case 'ANO_CIVIL':
      return regra.periodoMeses === 12 ? `${n} por ano civil (jan–dez)` : `${n} a cada ${p}, contados a partir de 1º de janeiro`;
    case 'DATA_FIXA':
      return `${n} a cada ${p}, contados a partir de ${regra.dataFixa ? diaMes(new Date(`${regra.dataFixa}T00:00:00Z`)) : '(data não definida)'}`;
    case 'NASCIMENTO':
      return `${n} a cada ${p}, contados a partir do aniversário do usuário`;
    case 'CR':
      return `${n} a cada ${p}, contados a partir do dia e mês da validade do CR`;
    case 'CRAF':
      return `${n} a cada ${p}, contados a partir do dia e mês da validade do CRAF`;
    case 'ULTIMOS_MESES':
      return `${n} nos últimos ${regra.periodoMeses} meses (janela móvel)`;
  }
}

/** Período atual de contagem para um usuário, segundo a regra. */
export function calcularPeriodo(regra: RegraHabitualidade, ancoras: AncorasUsuario, agora = new Date()): Periodo {
  const hoje = diaUtc(agora);
  const meses = Math.max(1, regra.periodoMeses);

  if (regra.base === 'ULTIMOS_MESES') {
    const amanha = new Date(hoje.getTime() + 86_400_000);
    return { inicio: somarMeses(amanha, -meses), fim: amanha, baseUsada: 'ULTIMOS_MESES', faltaDado: false, descricao: `Últimos ${meses} meses` };
  }

  let ancora: Date | null = null;
  let descricao = '';
  switch (regra.base) {
    case 'DATA_FIXA':
      ancora = regra.dataFixa ? new Date(`${regra.dataFixa}T00:00:00Z`) : null;
      descricao = 'Período definido pela norma';
      break;
    case 'NASCIMENTO':
      ancora = ancoras.dataNascimento ?? null;
      descricao = 'Contado a partir do seu aniversário';
      break;
    case 'CR':
      ancora = ancoras.crValidade ?? null;
      descricao = 'Contado a partir da data do seu CR';
      break;
    case 'CRAF':
      ancora = ancoras.crafValidade ?? null;
      descricao = 'Contado a partir da data do seu CRAF';
      break;
  }

  let baseUsada: BasePeriodo = regra.base;
  let faltaDado = false;
  if (!ancora || Number.isNaN(ancora.getTime())) {
    faltaDado = regra.base !== 'ANO_CIVIL';
    baseUsada = 'ANO_CIVIL';
    ancora = new Date(Date.UTC(2000, 0, 1));
    descricao = meses === 12 ? 'Ano civil (jan–dez)' : `A cada ${rotuloPeriodo(meses)} desde 1º de janeiro`;
  }
  ancora = diaUtc(ancora);

  // Períodos de `meses` meses repetidos a partir da âncora (para frente ou para trás): acha o que contém hoje.
  const diferenca = (hoje.getUTCFullYear() - ancora.getUTCFullYear()) * 12 + (hoje.getUTCMonth() - ancora.getUTCMonth());
  let k = Math.floor(diferenca / meses);
  while (somarMeses(ancora, k * meses) > hoje) k--;
  while (somarMeses(ancora, (k + 1) * meses) <= hoje) k++;

  return { inicio: somarMeses(ancora, k * meses), fim: somarMeses(ancora, (k + 1) * meses), baseUsada, faltaDado, descricao };
}

export function validarRegra(regra: RegraHabitualidade): string | null {
  if (!Number.isInteger(regra.minimo) || regra.minimo < 1 || regra.minimo > 365) return 'O mínimo deve ser um número entre 1 e 365.';
  if (!Number.isInteger(regra.periodoMeses) || regra.periodoMeses < 1 || regra.periodoMeses > 120) return 'O período deve ter entre 1 e 120 meses.';
  if (!BASES.includes(regra.base)) return 'Base de contagem inválida.';
  if (regra.base === 'DATA_FIXA' && !/^\d{4}-\d{2}-\d{2}$/.test(regra.dataFixa ?? '')) return 'Informe a data de início (AAAA-MM-DD).';
  return null;
}
