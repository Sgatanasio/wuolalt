# How UCO structures degrees and subjects

Research for [issue #2](https://github.com/Sgatanasio/wuolalt/issues/2). Universidad de Córdoba, Spain (uco.es). Sources read on 2026-12-12. Undergraduate degrees (*grados*) only.

## Short answer

- **Degrees** have a stable national code in RUCT, the ministry's register of official titles. The degree list exports to Excel.
- **Subjects** have a six-digit UCO code, published in HTML tables and PDF teaching guides. I found no machine-readable source of UCO's subjects.
- **A subject can belong to several degrees.** Sometimes they share one code, but usually each degree has its own, even for what is taught as one subject.
- **A double degree is not a degree in RUCT.** It is an itinerary over two degrees that reuses their subject codes.
- **When a plan changes, the degree keeps its RUCT code.** Unchanged subjects keep their code, and new or replaced subjects get a new one. Old and new coexist for years.
- **No reuse licence was found for uco.es data.** BOE, the state gazette, can be reused with attribution, but the plan checked there has no subject codes.

## Findings

### 1. Sources, and what is machine-readable

| Source | Contains | Format |
|---|---|---|
| [RUCT](https://www.educacion.gob.es/ruct/consultaestudios?actual=estudios) | Official degrees: code, name, status, centre, history, BOE links. 39 results for UCO (university code `006`, level *Grado*) | HTML, with an Excel export of the results |
| [UCO list of degrees by centre](http://www.uco.es/grados/listado-general-por-centro) | Degrees and double degrees | HTML |
| Faculty pages, e.g. [Computer Engineering](https://www.uco.es/eps/es/programas-asignaturas-ing-informatica) | Subjects by year and term: code, name, ECTS, type, guide links | HTML, with a different layout per faculty |
| eGuiado teaching guides, e.g. [101380, 2026-27](https://www.uco.es/eguiado/guias/2026-27/101380es_2026-27.pdf) | One subject in one academic year: code, name, degree or degrees, year, ECTS | PDF, at `/eguiado/guias/{year}/{code}es_{year}.pdf` |
| BOE, e.g. [BOE-A-2026-14648](https://www.boe.es/diario_boe/xml.php?id=BOE-A-2026-14648) | The official plan: modules, subject names, ECTS. **No UCO subject codes** | XML, with a [daily index API](https://www.boe.es/datosabiertos/) |

- The national open-data catalogue returns [no datasets for `U00600001`](https://datos.gob.es/apidata/catalog/dataset/publisher/U00600001.json), which appears to be UCO's public-body code. Other universities do publish there: [a title search for "asignaturas"](https://datos.gob.es/apidata/catalog/dataset/title/asignaturas.json?_pageSize=50) finds yearly subject datasets from Extremadura and from publisher `U01600001`.
- UCO has published an [electives list for 2021-22](https://www.uco.es/gestion/sigma/images/doc/optlcc/optGRADO21.pdf) covering many degrees, but only as a PDF.
- Some guides sit outside eGuiado, such as [this one on the faculty's site](https://www.uco.es/filosofiayletras/images/documentos/25-26/guias/guias_2025-26_267010es_2025-26.pdf), so the URL pattern is not complete.

### 2. Codes

**Degrees.** RUCT codes have seven digits: History `2501781`, Biochemistry `2501784`, Biotechnology `2504153`, Computer Engineering `2501799` ([RUCT search](https://www.educacion.gob.es/ruct/consultaestudios?actual=estudios)). [History's record](https://www.educacion.gob.es/ruct/estudio.action?codigoCiclo=SC&codigoTipo=G&CodigoEstudio=2501781&actual=estudios) lists its 2010 registration and modifications in 2012, 2019, 2024 and 2025, all under one code.

**Subjects.** The guide for *Introducción a la Programación* carries code `101380` in [2012-13](https://www.uco.es/eguiado/guias/2012-13/101380es_2012-13.pdf), [2018-19](https://www.uco.es/eguiado/guias/2018-19/101380es_2018-19.pdf) and [2026-27](https://www.uco.es/eguiado/guias/2026-27/101380es_2026-27.pdf).

Names are weaker identifiers than codes. *Química* is both `101830` and `638001` (section 3).

### 3. Subjects shared between degrees

Three patterns exist:

**One code, several degrees.** *Idioma Moderno I: Alemán* is `100536`, and its [guide](https://www.uco.es/eguiado/guias/2026-27/100536es_2026-27.pdf) names both English Studies and Hispanic Philology as its plan. The pages of [English Studies](https://www.uco.es/filosofiayletras/es/grado-estudios-ingleses) and [Hispanic Philology](https://www.uco.es/filosofiayletras/es/grado-de-filologia-hispanica) have 16 codes in common, all of them modern languages (German, Arabic, French, Italian).

**One subject taught, one code per degree.** The [Biochemistry and Biotechnology double degree](https://www.uco.es/ciencias/es/planificacion-ensenanza-doble-gr-bioq-biot) lists *Química* as `101830 / 638001`: [101830](https://www.uco.es/eguiado/guias/2026-27/101830es_2026-27.pdf) is the Biochemistry code and [638001](https://www.uco.es/eguiado/guias/2026-27/638001es_2026-27.pdf) the Biotechnology one. The two guides are nearly identical. The page pairs codes this way for 21 subjects. UCO describes [120 ECTS as common to both degrees](https://www.uco.es/ciencias/es/datos-titulo-doble-gr-bioq-biot).

**No overlap.** The [History](https://www.uco.es/filosofiayletras/es/grado-de-historia) and [History of Art](https://www.uco.es/filosofiayletras/es/grado-historia-del-arte) pages share no codes.

UCO's own [eGuiado FAQ](https://www.uco.es/eguiado/images/eguiadoFAQ.pdf) (2015) confirms the first two. A subject with the same code in two degrees needs one guide, which names both. Linked groups from different degrees have different codes and need one guide each.

### 4. Double degrees

National law defines them as a [specific itinerary built from the subjects of two separate degrees](https://www.boe.es/buscar/act.php?id=BOE-A-2021-15781#a2-6), and passing it yields both titles (RD 822/2021, art. 24). UCO's 39 RUCT results contain no double degree.

Codes are reused, not created. In [History + History of Art](https://www.uco.es/filosofiayletras/es/icghistoria-historiaarte):

- Every subject is marked with its home degree: `100636` *Geografía universal* (HA) and `100687` *Antropología social* (H) keep the codes they have in the single degrees.
- A recognition table says what each one counts as. Art's `100633` *Introducción a la historia: prehistoria, antigüedad y edad media* is covered by taking History's `100710` *Tendencias historiográficas I*. These are **different subjects**, so recognition is not identity.
- The itinerary has its own versions, shown as 2016, 2020 and 2025 plans.

### 5. When a plan changes

**Modification, the common case.** The degree continues and only some subjects change:

- [History's 2025 plan](https://www.uco.es/filosofiayletras/es/grado-de-historia) mixes old codes (`100683`) with new ones (`267001`). It starts with year 1 in 2025-26 and reaches year 4 in 2028-29, while the 2010 plan is still listed alongside.
- `102773` *Historia Social de la Edad Moderna* is marked as replaced by `267010` *Historia de la Iglesia en la Europa Moderna*.
- [Computer Engineering](https://www.uco.es/eps/es/programas-asignaturas-ing-informatica) lists `101411` *Seguridad Informática* for 2025-26 and `283001` *Seguridad de la Información* for 2026-27.
- A rename can also mean a new code. In [Tourism](https://www.uco.es/trabajo/es/gturismo-planificacion), `101693` *Contabilidad Financiera* became `288002` *Contabilidad de empresas turísticas*.

**Phasing out.** Teaching stops before the subject disappears. [Labour Relations](https://www.uco.es/trabajo/es/grelacioneslaborales-calendario-implantacion) publishes a calendar by year of study: modified subjects keep the right to an exam without teaching, and students who still fail enrol in the new equivalent. The table there also maps "any elective" to "any current elective", so equivalence is not always one to one.

**Extinction of a whole degree.** It is marked "a extinguir" in RUCT and wound down [one year at a time](https://www.boe.es/buscar/act.php?id=BOE-A-2021-15781#a3-6) if it loses accreditation (RD 822/2021, art. 34). *Finanzas y Contabilidad* (`2501790`) has that status in RUCT today. The Faculty of Philosophy and Letters sets out [its own schedule](https://www.uco.es/filosofiayletras/images/documentos/esquema-extincion-titulo.pdf), with one extra year without teaching.

### 6. Terms for reuse

- **uco.es:** I found no licence or general legal notice. The home page links to none, and `/aviso-legal` returns 404. Some units hosted there have their own, more restrictive notices, such as [FISIDEC](https://www.uco.es/organiza/centros/fisidec/aviso-legal/).
- **Crawling:** [robots.txt](https://www.uco.es/robots.txt) disallows the whole of www.uco.es for every agent except Googlebot, Bingbot and Exabot.
- **Public-sector reuse law:** [Ley 37/2007, art. 3.3.g](https://www.boe.es/buscar/act.php?id=BOE-A-2007-19814#a3) excludes documents held by educational institutions, other than research data. My reading, not legal advice: that law gives no right to reuse UCO's catalogue, but it does not forbid it either.
- **BOE:** [reuse is allowed, commercial or not](https://www.boe.es/informacion/aviso_legal/index.php), citing the source with a link and without distorting the meaning.
- **RUCT:** the [ministry's notice](https://www.ciencia.gob.es/InfoGeneralPortal/AvisoLegal.html), linked from RUCT, forbids reproducing content without citing its origin "or without having requested authorisation where applicable".

## Not verified

- Whether UCO would permit reuse of its subject list, or supply it as data. Only UCO can answer.
- Whether a subject code is ever reused for a different subject. I saw no case, but found no rule either.
- What the first three digits mean. New codes come in blocks (`267` History, `638` Biotechnology), which suggests a plan or a modification. That is an inference.
- How common each sharing pattern is. I compared about a dozen degrees, not all 39.
- UCO's current regulation on double degrees (Reglamento 1/2024, BOUCO 2026/00858). The notice exists, but I could not open its text.
- That `U00600001` is UCO's code in the national catalogue. It is inferred from secondary evidence, though title searches also found no UCO dataset.
- Master's degrees, doctorates and UCO's own non-official titles were not examined.

Because of robots.txt, pages were opened one by one and not crawled.

## Implications for the domain model

Options for the human to decide, not decisions.

1. **Is a Subject owned by one Degree?** The evidence says no, since `100536` belongs to two. Options: a many-to-many link between Subject and Degree, or one Subject per degree and code, accepting duplicates.
2. **Are `101830` and `638001` one Subject or two?** This decides whether a Biotechnology student finds notes uploaded for Biochemistry. Options: one Subject with several official codes, two Subjects joined by an equivalence, or two unrelated Subjects. Official recognition alone is not a safe basis for merging (section 4).
3. **Is a double degree a Degree?** Options: a Degree in its own right, a separate concept that refers to two Degrees, or left out, with its students browsing the two single degrees. Leaving it out loses no subjects in the cases checked.
4. **Does the Study Plan belong in the model?** Subjects change by plan while the Degree persists. Options: model the plan and its versions, or only let a Subject be retired and optionally point to its successor.
5. **What happens to notes for a retired Subject?** They stay useful, because students sit exams after teaching ends. This suggests retiring Subjects and never deleting them.
6. **What identifies a Subject?** The UCO code is stable but local to UCO, so it needs the University beside it. Names are not unique. RUCT codes suit Degrees, but double degrees have none.
7. **What does Academic Year mean?** UCO uses two notions: the calendar year of a guide (2026-27) and the year of study (1st to 4th). The second belongs to a subject within a degree. The glossary may need two terms.
8. **How does the catalogue get filled?** With no open dataset and a restrictive robots.txt, the options are manual entry, asking UCO for the data, or starting from BOE and adding codes by hand.
