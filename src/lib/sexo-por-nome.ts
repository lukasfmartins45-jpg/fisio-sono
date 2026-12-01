import { prisma } from "@/lib/prisma";

/**
 * Tenta adivinhar o sexo (masculino/feminino) a partir do primeiro nome,
 * usando uma lista de nomes brasileiros comuns + uma regra de
 * terminação como reserva. É só um ponto de partida (pode errar em nomes
 * raros ou estrangeiros) — sempre pode ser corrigido manualmente no
 * cadastro do paciente.
 */

const NOMES_FEMININOS = new Set([
  "MARIA", "ANA", "FRANCISCA", "ANTONIA", "ADRIANA", "JULIANA", "MARCIA",
  "FERNANDA", "PATRICIA", "ALINE", "SANDRA", "CAMILA", "AMANDA", "BRUNA",
  "JESSICA", "LETICIA", "JULIA", "LUCIANA", "VANESSA", "MARIANA", "GABRIELA",
  "VALERIA", "VERA", "TEREZA", "TEREZINHA", "ROSA", "ROSANGELA", "ROSANA",
  "REGINA", "RAIMUNDA", "RAQUEL", "PRISCILA", "PAULA", "MONICA", "MICHELE",
  "MARTA", "MARLENE", "MARILENE", "MARIANE", "MARINA", "LUCIA", "LUIZA",
  "LORENA", "LIVIA", "LILIAN", "LAIS", "KARINA", "KARLA", "JOSEFA",
  "JOANA", "JOSELIA", "JOSILENE", "IVONE", "IRACEMA", "HELOISA", "HELENA",
  "GRACIELA", "GLORIA", "GISELE", "GILVANIA", "GERALDA", "FATIMA", "EUNICE",
  "ESTER", "ERICA", "ELISANGELA", "ELIANE", "ELAINE", "EDNA", "EDILENE",
  "DANIELA", "DEBORA", "DAYANE", "CRISTINA", "CRISTIANE", "CONCEICAO",
  "CLEIDE", "CLAUDIA", "CICERA", "CELIA", "CARLA", "CAROLINA", "CATIA",
  "BEATRIZ", "BARBARA", "AURORA", "AUGUSTA", "ALICE", "ALICIA", "ALESSANDRA",
  "SOLANGE", "SONIA", "SIMONE", "SILVANA", "SILVIA", "SUELI", "SUZANA",
  "TATIANE", "TATIANA", "THAIS", "THAMIRES", "VALDETE", "VALDIRENE",
  "VANIA", "VERONICA", "VITORIA", "YASMIN", "WILMA", "ZULEIDE", "ZENAIDE",
  "NATALIA", "NADIA", "NEUSA", "NEIDE", "NILZA", "NUBIA", "OLGA", "OLIVIA",
  "ODETE", "MARGARIDA", "MAGDA", "MADALENA", "LUCINEIDE", "LUCINDA",
  "LINDALVA", "LEIDIANE", "LEONOR", "LAUDICEIA", "KEILA", "KATIA",
  "JUCIARA", "JOVELINA", "JOICE", "IZABEL", "IRENE", "IDALINA", "HOSANA",
  "GEOVANA", "GEISA", "FRANCIELE", "FLAVIA", "EVELYN", "ESMERALDA",
  "ELZA", "ELOISA", "ELISABETE", "DEUSA", "DALVA", "CRISTIANA", "CLARICE",
  "CLARA", "CECILIA", "BENEDITA", "APARECIDA", "ANGELA", "ANGELICA",
  "ANDREIA", "ANDREA", "ALZIRA", "ALMERINDA", "AILTON", "AGOSTINHA",
  "ADELIA", "ADELAIDE", "ISABEL", "ISADORA", "ISAURA", "IVANILDE",
  "IVANI", "JACQUELINE", "JANAINA", "JANE", "JEANE", "JOVANA", "JUSSARA",
  "KELLY", "LARISSA", "LAURA", "LAUREN", "LEDA", "LENI", "LETICIA",
  "LIDIA", "LILIA", "LORRANE", "LOURDES", "LUANA", "LUCILENE", "MARCELA",
  "MARILIA", "MARILZA", "MARISA", "MAURICEIA", "MILENA", "MIRIAM",
  "MIRELA", "NATACHA", "NATHALIA", "NAYARA", "NELLY", "NICOLE", "NILCEA",
  "NOEMIA", "PALOMA", "PAMELA", "PENHA", "PERPETUA", "RAFAELA", "RENATA",
  "RITA", "ROBERTA", "RONALDA", "ROSEANE", "ROSELI", "ROSELY", "ROSIMEIRE",
  "ROSINEIDE", "ROSIVANIA", "SABRINA", "SARA", "SEVERINA", "SHEILA",
  "SUELEN", "TAMARA", "THALITA", "TICIANE", "VALQUIRIA", "VANDA",
  "WANDA", "WILLIANE", "YARA", "YOLANDA", "ZELIA", "ZILDA", "ZILMA",
  "ELIZABETE", "ELISABETE", "ADRIANE", "SIMONE", "IVETE", "GRACE",
  "JUCILENE", "MARILENE", "DENISE", "GISELE", "ESTEFANE",
]);

const NOMES_MASCULINOS = new Set([
  "JOSE", "JOAO", "ANTONIO", "FRANCISCO", "CARLOS", "PAULO", "PEDRO",
  "LUCAS", "LUIZ", "MARCOS", "LUIS", "GABRIEL", "RAFAEL", "DANIEL",
  "MARCELO", "BRUNO", "EDUARDO", "FELIPE", "RAIMUNDO", "RODRIGO",
  "MANOEL", "MANUEL", "SEBASTIAO", "FABIO", "ALEXANDRE", "RICARDO",
  "GUSTAVO", "LEONARDO", "ANDRE", "THIAGO", "TIAGO", "VINICIUS",
  "DIEGO", "ADRIANO", "JORGE", "JULIO", "WELLINGTON", "WESLEY",
  "ANDERSON", "DOUGLAS", "MARCIO", "SERGIO", "ROBERTO", "MAURICIO",
  "CLAUDIO", "RONALDO", "ALEXSANDRO", "ALISSON", "ANTONIO", "ARTUR",
  "AUGUSTO", "BENEDITO", "CAIO", "CELSO", "CICERO", "CLEBER", "CRISTIANO",
  "DARIO", "DAVI", "DAVID", "DENILSON", "DIONISIO", "DOMINGOS", "EDGAR",
  "EDMILSON", "EDSON", "EDUARDO", "ELIAS", "ELIEZER", "EMERSON",
  "ERICK", "ERIK", "EVERTON", "EZEQUIEL", "FABRICIO", "FERNANDO",
  "FLAVIO", "FRANCISCO", "GERALDO", "GILBERTO", "GILSON", "HELIO",
  "HENRIQUE", "HUGO", "IGOR", "IVAN", "IVO", "JAIME", "JAIR", "JEFFERSON",
  "JOACIR", "JOAQUIM", "JONAS", "JONATHAN", "JOSIAS", "JUAREZ", "JUNIOR",
  "KLEBER", "LAERTE", "LEANDRO", "LEVI", "LINDOMAR", "LUCIANO", "MAICON",
  "MARCIO", "MARIO", "MATEUS", "MATHEUS", "MAX", "MICHEL", "MIGUEL",
  "MILTON", "MOACIR", "MOISES", "MURILO", "NELSON", "NILTON", "NILSON",
  "NIVALDO", "NORBERTO", "OSVALDO", "OSCAR", "OTAVIO", "PABLO", "PAULO",
  "RAFAEL", "REGINALDO", "RENATO", "REURISSON", "ROBSON", "RODNEY",
  "ROMARIO", "ROMILSON", "RONAN", "RUBENS", "SAMUEL", "SANDRO", "SAULO",
  "SIDNEY", "SILVIO", "SIMAO", "TADEU", "TARCISIO", "TELMO", "TEODORO",
  "UBIRATAN", "URIAS", "VALDEMAR", "VALDIR", "VALMIR", "VALTER",
  "VANDERLEI", "VICTOR", "VITOR", "WAGNER", "WALDIR", "WALTER",
  "WANDERLEY", "WASHINGTON", "WILLIAM", "WILSON", "YAGO", "YURI",
  "ZACARIAS", "ZECA", "ADEMIR", "ADILSON", "AGENOR", "AILTON", "ALAN",
  "ALBERTO", "ALDO", "AMADEU", "AMAURI", "AMILTON", "ARI", "ARIEL",
  "ARISTIDES", "ARNALDO", "ARTHUR", "ATAIDE", "AURELIO", "BENTO",
  "BERNARDO", "CAETANO", "CALEBE", "CAMILO", "CASSIO", "CESAR",
  "CHARLES", "CHRISTIAN", "CLAUDEMIR", "CLEITON", "CLOVIS", "DEMERVAL",
  "DERICK", "DIRCEU", "DIVINO", "DJALMA", "EDILSON", "EDIVALDO",
  "ELENILSON", "ELIEL", "ELIO", "ELTON", "ERALDO", "ERASMO", "ERIVELTON",
  "ERNESTO", "EUCLIDES", "EUGENIO", "EURICO", "EUSTAQUIO", "EVALDO",
  "EVANDRO", "FABIANO", "FELIX", "FIRMINO", "FLORIANO", "FRANCELINO",
  "GENIVAL", "GENTIL", "GERSON", "GETULIO", "GIDALTI", "GILMAR",
  "GIOVANNI", "GIVANILDO", "GOMES", "HAROLDO", "HEITOR", "HELDER",
  "HERBERT", "HERMES", "HERON", "HILARIO", "HIPOLITO", "HORACIO",
  "HUMBERTO", "IDELFONSO", "INACIO", "IRINEU", "ISAAC", "ISAIAS",
  "ISMAEL", "ITAMAR", "JACINTO", "JADER", "JANDIR", "JARBAS", "JEAN",
  "JEOVA", "JERONIMO", "JESUS", "JOEL", "JOILSON", "JONAS", "JOSAFA",
  "JOSUE", "JOVANE", "JULIO", "JUSTINO", "LAURO", "LAZARO", "LEOMAR",
  "LEONEL", "LEONIDAS", "LEOVEGILDO", "LINO", "LOURENCO", "LUCIO",
  "MACIEL", "MAGNO", "MANASSES", "MARCELINO", "MARCIANO", "MATIAS",
  "MAXWELL", "MEIRELES", "MELQUIADES", "MOACYR", "MODESTO", "NATANAEL",
  "NEI", "NEIVALDO", "NERI", "NILO", "NIVALDO", "NOE", "NORMAN",
  "ONOFRE", "ORLANDO", "OSMAR", "OSVALDO", "OTACILIO", "OZIAS",
  "PASCOAL", "PATRICK", "PERICLES", "PLACIDO", "PLINIO", "QUINTINO",
  "RAUL", "REMI", "REYNALDO", "ROGERIO", "ROLAND", "ROMEU", "ROMULO",
  "ROQUE", "RUI", "SALOMAO", "SALVADOR", "SANTIAGO", "SATURNINO",
  "SEVERINO", "SILAS", "SOCRATES", "SOLON", "SOSTENES", "SUEL",
  "TACIO", "TARCISO", "TEOFILO", "TIBURCIO", "TITO", "TOBIAS",
  "TULIO", "URBANO", "VALDECI", "VALDENIR", "VALDINEI", "VALDOMIRO",
  "VALENTIM", "VALMOR", "VANDERLEI", "VENANCIO", "VICENTE", "VIRGILIO",
  "VITALINO", "VIVALDO", "XAVIER", "ZENILDO", "ZEQUINHA",
]);

// Alguns nomes terminados em "a" que são masculinos (exceção à regra geral).
const MASCULINOS_TERMINADOS_EM_A = new Set([
  "LUCA", "JOSUA", "ELIAS", "JOAQUIM", "ISAIAS", "MATIAS", "TOBIAS",
  "EZEQUIAS", "JEREMIAS", "AMAURI", "JEDAIAS",
]);

function removerAcentos(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function inferirSexoPeloNome(nomeCompleto: string): "MASCULINO" | "FEMININO" | null {
  const primeiroNome = removerAcentos(nomeCompleto.trim().split(/\s+/)[0] ?? "").toUpperCase();
  if (!primeiroNome) return null;

  if (NOMES_FEMININOS.has(primeiroNome)) return "FEMININO";
  if (NOMES_MASCULINOS.has(primeiroNome)) return "MASCULINO";

  if (primeiroNome.endsWith("A") && !MASCULINOS_TERMINADOS_EM_A.has(primeiroNome)) {
    return "FEMININO";
  }
  if (/[ONMRSUZL]$/.test(primeiroNome)) return "MASCULINO";

  return null;
}

/**
 * Preenche o sexo dos pacientes que ainda não têm esse campo, usando o
 * primeiro nome como pista. Nunca sobrescreve quem já tem sexo definido
 * (seja preenchido manualmente ou por uma rodada anterior desta função).
 */
export async function preencherSexoPeloNomeDosPacientesSemSexo() {
  const pacientes = await prisma.patient.findMany({
    where: { sexo: null },
    select: { id: true, nome: true },
  });

  let atualizados = 0;
  let semInferencia = 0;
  for (const paciente of pacientes) {
    const sexo = inferirSexoPeloNome(paciente.nome);
    if (!sexo) {
      semInferencia++;
      continue;
    }
    await prisma.patient.update({ where: { id: paciente.id }, data: { sexo } });
    atualizados++;
  }

  return { total: pacientes.length, atualizados, semInferencia };
}
