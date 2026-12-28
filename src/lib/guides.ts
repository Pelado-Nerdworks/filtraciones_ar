/**
 * The "¿Se filtraron tus datos?" guides, one per kind of exposed data.
 *
 * What these pages are, and what they are not. They are *not* a lookup: this
 * site never stores leaked records and never holds an identifier of a victim,
 * so it cannot answer whether one particular DNI or CUIT appears in a leak, and
 * every guide says so in those words. What they do is explain one kind of data
 * — what it is, what somebody can do with it, what you can do about it — and
 * list the published cases of the register that exposed it.
 *
 * Content rules, the same ones that govern `lib/incident-detail.ts`:
 *
 *  - no invented facts. The only law, deadline and authority named here are the
 *    ones the detail page already states: article 14 of Ley 25.326, its ten
 *    running days, and the AAIP as the enforcement authority. No telephone
 *    number, no form, no other deadline;
 *  - one external link at most, {@link AAIP_URL}, which is the authority's own
 *    page about personal data;
 *  - no promise that any of this fixes the problem. The steps are what a person
 *    can do, not an outcome anybody can guarantee;
 *  - the list of cases is derived from the register, never typed here, so a
 *    guide cannot claim a case the register does not hold.
 *
 * Code and comments are in English; user-facing strings are in Argentine
 * Spanish, following `lib/taxonomy.ts`.
 */

import type { DataCategory, Incident } from '../types/incident.ts';
import { sortByDateDesc, uniqueById } from './stats.ts';

/** The enforcement authority's own page. The only external link in a guide. */
export const AAIP_URL = 'https://www.argentina.gob.ar/aaip/datospersonales';

export interface GuideStep {
  readonly title: string;
  readonly body: string;
}

export interface Guide {
  /** URL segment, under `/guia/`. */
  readonly slug: string;
  /** Short name of the data, as the home page lists it. */
  readonly label: string;
  /** Categories whose published cases this guide lists. */
  readonly categories: readonly DataCategory[];
  /** Page `<h1>`. */
  readonly heading: string;
  /** `<title>` and meta description. */
  readonly title: string;
  readonly description: string;
  /** What this data is, in one paragraph. */
  readonly what: string;
  /** What can happen when it is exposed. One sentence each. */
  readonly risks: readonly string[];
  /** What a person can do. Concrete, in order. */
  readonly steps: readonly GuideStep[];
}

/**
 * The right that applies whatever the data is, so every guide opens with it.
 * It restates article 14 of Ley 25.326 and nothing beyond it.
 */
const ACCESS_STEP: GuideStep = {
  title: 'Pedile a la organización los datos que tiene sobre vos',
  body: 'Acreditá tu identidad y pedí por escrito qué datos tuyos tiene y qué pasó con ellos. Usá un medio que te deje probar qué pediste y cuándo lo recibieron. El plazo para responderte es de 10 días corridos desde la intimación fehaciente, por el artículo 14 de la Ley 25.326.',
};

/** Where a complaint goes when the organization does not answer. */
const COMPLAINT_STEP: GuideStep = {
  title: 'Si no te responden, podés reclamar',
  body: 'El reclamo va a la Agencia de Acceso a la Información Pública, que es la autoridad de aplicación de la ley de datos personales en Argentina.',
};

/** Advice that is the same for anything that makes a message more believable. */
const PHISHING_STEP: GuideStep = {
  title: 'Desconfiá de los mensajes que te apuren',
  body: 'Cuando alguien sabe tus datos, un engaño se vuelve mucho más creíble. Ante cualquier mensaje que te meta prisa, entrá al sitio oficial o llamá por tu cuenta al número que ya tenías, nunca por el enlace o el teléfono que te mandaron.',
};

export const GUIDES: readonly Guide[] = [
  {
    slug: 'dni',
    label: 'DNI',
    categories: ['national-id'],
    heading: 'Se filtró tu DNI',
    title: 'Se filtró tu DNI: qué puede pasar y qué podés hacer — filtraciones.ar',
    description:
      'Qué significa que quede expuesto tu número de DNI, qué puede hacer alguien con él y qué pasos podés dar. Más los casos del registro que expusieron documentos de identidad.',
    what: 'El número de DNI identifica a una persona en casi cualquier trámite del país: lo piden bancos, obras sociales, organismos públicos, empresas de servicios y comercios. Por eso aparece en muchísimas bases de datos, y por eso cuando una de esas bases queda expuesta el número suele estar adentro, muchas veces junto al nombre, la fecha de nacimiento o una foto del documento.',
    risks: [
      'Alguien puede hacerse pasar por vos en un trámite: abrir una cuenta, pedir un crédito o contratar un servicio a tu nombre.',
      'Con el número a mano, un llamado o un mensaje que dice ser del banco o de un organismo suena mucho más creíble.',
      'El número de DNI no se cambia, así que el dato queda circulando aunque el caso se cierre.',
    ],
    steps: [
      ACCESS_STEP,
      {
        title: 'Estate atento a trámites a tu nombre',
        body: 'Revisá cada tanto tu informe crediticio. Si aparece una cuenta, un crédito o una deuda que no reconocés, desconocelo por escrito ante la entidad y guardá la constancia.',
      },
      PHISHING_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'cuil-o-cuit',
    label: 'CUIL o CUIT',
    categories: ['tax-id'],
    heading: 'Se filtró tu CUIL o CUIT',
    title: 'Se filtró tu CUIL o CUIT: qué puede pasar y qué podés hacer — filtraciones.ar',
    description:
      'Qué significa que quede expuesto tu CUIL o CUIT, qué puede hacer alguien con él y qué pasos podés dar. Más los casos del registro que expusieron esos datos.',
    what: 'El CUIL y el CUIT son la clave con la que te identifican el sistema previsional, el fisco y cualquier relación laboral o comercial. Se arman a partir del número de DNI, así que quien tiene uno tiene casi el otro, y suelen aparecer en padrones de empleados, bases de afiliados y registros de clientes.',
    risks: [
      'Sirve para armar un perfil tuyo: con el CUIL alguien puede cruzar dónde trabajás o qué cobertura tenés con datos de otras bases.',
      'Facilita hacerse pasar por vos en gestiones laborales, previsionales o comerciales.',
      'Igual que el DNI, no es un dato que puedas cambiar.',
    ],
    steps: [
      ACCESS_STEP,
      {
        title: 'Revisá que no haya movimientos a tu nombre',
        body: 'Mirá tus aportes y tu situación registrada cada tanto. Si figura un empleador, una actividad o un alta que no reconocés, pedí por escrito que lo corrijan ante el organismo que lo registró.',
      },
      PHISHING_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'tarjeta-bancaria',
    label: 'Tarjeta bancaria',
    categories: ['payment-card'],
    heading: 'Se filtraron los datos de tu tarjeta',
    title: 'Se filtraron los datos de tu tarjeta: qué hacer — filtraciones.ar',
    description:
      'Qué significa que queden expuestos los datos de una tarjeta de crédito o débito, qué puede pasar y qué pasos podés dar. Más los casos del registro que expusieron tarjetas.',
    what: 'Los datos de una tarjeta —el número, el vencimiento, el código de seguridad, el nombre del titular— alcanzan para pagar en muchos sitios sin tener la tarjeta en la mano. Es el tipo de dato que más rápido se convierte en plata, y por eso el registro lo trata como riesgo muy alto.',
    risks: [
      'Pueden intentar consumos a tu nombre, muchas veces chicos al principio para probar si la tarjeta responde.',
      'El dato se vende y se reutiliza: un número expuesto puede aparecer en varios intentos a lo largo del tiempo.',
      'Si el nombre y el correo viajaron con el número, el engaño telefónico que viene después es más convincente.',
    ],
    steps: [
      {
        title: 'Revisá tus movimientos y avisá al banco',
        body: 'Mirá los resúmenes de las últimas semanas y reportá cualquier consumo que no reconozcas. El banco puede desconocer el cargo y, si hace falta, reemplazar la tarjeta. No hace falta que esperes a que te avisen.',
      },
      {
        title: 'Pedí el reemplazo si la tarjeta estuvo involucrada',
        body: 'Una tarjeta cuyos datos circularon se cambia: es el único modo de que el número expuesto deje de servir. El banco es quien hace ese trámite.',
      },
      PHISHING_STEP,
      ACCESS_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'cbu-o-alias',
    label: 'CBU o alias',
    categories: ['bank-account'],
    heading: 'Se filtró tu CBU o tu alias',
    title: 'Se filtró tu CBU o tu alias: qué hacer — filtraciones.ar',
    description:
      'Qué significa que queden expuestos tu CBU o tu alias, qué puede pasar y qué pasos podés dar. Más los casos del registro que expusieron cuentas bancarias.',
    what: 'El CBU y el alias identifican tu cuenta para recibir transferencias. Por sí solos no dejan sacar plata de la cuenta, pero sí dicen dónde tenés cuenta y, cuando viajan junto a tu nombre y tu documento, completan un perfil bastante preciso.',
    risks: [
      'Sirven para engaños de cobro: alguien se hace pasar por vos o por quien te tiene que pagar y cambia los datos de la transferencia.',
      'Con la cuenta identificada, los mensajes que dicen ser de tu banco suenan reales.',
      'El alias se puede cambiar; el CBU no.',
    ],
    steps: [
      {
        title: 'Mirá los movimientos y hablá con tu banco',
        body: 'Revisá las últimas semanas y reportá cualquier movimiento que no reconozcas. Si usás alias, podés cambiarlo desde tu banco.',
      },
      {
        title: 'Confirmá los datos antes de transferir o de cobrar',
        body: 'Si alguien te avisa que «cambió el CBU» para un pago, confirmalo por un canal que ya tenías, no por el mismo mensaje que te llegó.',
      },
      PHISHING_STEP,
      ACCESS_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'contrasena',
    label: 'Contraseña',
    categories: ['password'],
    heading: 'Se filtró tu contraseña',
    title: 'Se filtró tu contraseña: qué hacer — filtraciones.ar',
    description:
      'Qué significa que quede expuesta una contraseña, por qué importa si la repetís y qué pasos podés dar. Más los casos del registro que expusieron claves.',
    what: 'Una contraseña filtrada es una llave que ya no es solo tuya. A veces queda expuesta tal cual, en texto plano; otras veces, cifrada de un modo que igual permite probarla. Lo que la vuelve grave casi siempre no es el sitio del que salió, sino que esa misma clave abra otras cuentas.',
    risks: [
      'Pueden entrar a la cuenta del sitio afectado y a cualquier otra donde uses la misma clave.',
      'Desde adentro de una cuenta tuya, un mensaje a tus contactos parece legítimo.',
      'Las claves filtradas se prueban de forma automática en muchos sitios a la vez.',
    ],
    steps: [
      {
        title: 'Cambiala, y cambiala donde la repitas',
        body: 'Empezá por el sitio de la organización afectada y seguí por cualquier otro lado donde uses esa misma clave. Si repetís claves, alcanza con una filtración para que entren a todo lo demás.',
      },
      {
        title: 'Activá el segundo factor donde se pueda',
        body: 'Con un código además de la clave, una contraseña filtrada por sí sola deja de alcanzar para entrar.',
      },
      PHISHING_STEP,
      ACCESS_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'historia-clinica',
    label: 'Historia clínica',
    categories: ['health'],
    heading: 'Se filtró tu historia clínica',
    title: 'Se filtró tu historia clínica: qué hacer — filtraciones.ar',
    description:
      'Qué significa que queden expuestos datos de salud, qué puede pasar y qué pasos podés dar. Más los casos del registro que expusieron historias clínicas o datos médicos.',
    what: 'Los datos de salud son diagnósticos, tratamientos, estudios, coberturas: lo que una persona cuenta esperando que quede entre ella y quien la atiende. Son los datos más sensibles que registramos, y por eso un caso que los expone queda siempre en riesgo muy alto, sin importar qué más haya salido.',
    risks: [
      'Lo expuesto no se puede desexponer: a diferencia de una clave, un diagnóstico no se cambia.',
      'Quien sabe por qué te atendés puede usarlo para que le creas: llamados o mensajes que dicen ser de tu obra social o del prestador y nombran tu tratamiento.',
      'Puede derivar en trato desigual en ámbitos donde esa información no tendría que estar, como el laboral.',
    ],
    steps: [
      {
        title: 'Desconfiá de quien te hable de tu salud',
        body: 'Ni tu obra social ni el prestador te van a pedir claves, códigos ni pagos por teléfono o por mensaje. Si alguien lo hace nombrando tu tratamiento, cortá y comunicate por el canal oficial que ya conocías.',
      },
      ACCESS_STEP,
      {
        title: 'Pedí que corrijan lo que esté mal',
        body: 'Si en tus datos figura algo inexacto, podés pedir por escrito que lo rectifiquen. La ley de datos personales también cubre ese pedido.',
      },
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'telefono-o-correo',
    label: 'Teléfono o correo',
    categories: ['phone', 'email'],
    heading: 'Se filtró tu teléfono o tu correo',
    title: 'Se filtró tu teléfono o tu correo: qué hacer — filtraciones.ar',
    description:
      'Qué significa que queden expuestos tu teléfono o tu correo electrónico, qué puede pasar y qué pasos podés dar. Más los casos del registro que expusieron datos de contacto.',
    what: 'El teléfono y el correo son datos de contacto: parecen inofensivos porque los damos todo el tiempo, y en buena medida lo son por sí solos. El problema aparece cuando salen de una base junto con el nombre, el documento o la organización: ahí dejan de ser un contacto cualquiera y pasan a ser la puerta por donde entra un engaño hecho a tu medida.',
    risks: [
      'Mensajes y llamados que ya saben quién sos, dónde te atendés o con qué empresa sos cliente.',
      'Intentos de entrar a tus cuentas usando el correo como nombre de usuario.',
      'Más spam y más llamados, que es la parte molesta y la más visible.',
    ],
    steps: [
      PHISHING_STEP,
      {
        title: 'Reforzá la cuenta de correo',
        body: 'Si el correo quedó expuesto, revisá que su clave no esté repetida en otros sitios y activá el segundo factor. Es la cuenta desde la que se recuperan casi todas las demás.',
      },
      ACCESS_STEP,
      COMPLAINT_STEP,
    ],
  },
  {
    slug: 'domicilio',
    label: 'Domicilio',
    categories: ['address'],
    heading: 'Se filtró tu domicilio',
    title: 'Se filtró tu domicilio: qué hacer — filtraciones.ar',
    description:
      'Qué significa que quede expuesto tu domicilio, qué puede pasar y qué pasos podés dar. Más los casos del registro que expusieron direcciones.',
    what: 'El domicilio dice dónde vivís, y en una base suele venir acompañado del nombre y del documento. Es un dato que cambia poco y que, combinado con los demás, hace que cualquier mensaje o visita parezca de alguien que te conoce.',
    risks: [
      'Un engaño con tu dirección adentro es mucho más creíble, sobre todo si llega como aviso de una entrega o de un trámite.',
      'Sirve para armar un perfil completo cuando se cruza con otras bases.',
      'En casos de violencia o acoso, que la dirección circule es un riesgo en sí mismo.',
    ],
    steps: [
      PHISHING_STEP,
      ACCESS_STEP,
      {
        title: 'Pedí que lo actualicen o lo corrijan',
        body: 'Si el domicilio que la organización tiene está desactualizado o es incorrecto, podés pedir por escrito que lo rectifiquen. Si tu situación lo requiere, también podés pedir que dejen de usarlo para contactarte.',
      },
      COMPLAINT_STEP,
    ],
  },
];

/** The guide for a slug, or `undefined` when there is none. */
export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}

/** Path of a guide page, with the trailing slash the build emits. */
export function guidePath(slug: string): string {
  return `/guia/${slug}/`;
}

/**
 * The guide that covers one category, when there is one. `profile` has no
 * guide of its own — "perfil de usuario" is not a thing a reader can act on the
 * way a password or a card is — and this returns `undefined` for it rather
 * than pointing at a page about something else.
 */
export function guideForCategory(category: DataCategory): Guide | undefined {
  return GUIDES.find((guide) => guide.categories.includes(category));
}

/**
 * Published cases that exposed any of the categories of a guide, newest first.
 * Derived from the register: a guide can only list what the register holds, and
 * an empty result is a real answer, not a gap to fill.
 */
export function casesForGuide(
  guide: Guide,
  incidents: readonly Incident[],
): Incident[] {
  return sortByDateDesc(
    uniqueById(incidents).filter((incident) =>
      guide.categories.some((category) => incident.dataCategories.includes(category)),
    ),
  );
}
