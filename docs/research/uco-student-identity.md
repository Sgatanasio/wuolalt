# How can a UCO student be recognised?

Research for [#3](https://github.com/Sgatanasio/wuolalt/issues/3). Sources read 2026-12-12. UCO is Universidad de Córdoba, Spain (uco.es).

## Short answer

- **Email can show a UCO account, not a student.** Students and staff share `@uco.es`. A confirmed address means "holds, or recently held, a UCO mailbox". Student accounts outlast enrolment by design, and graduates who join the Alumni programme are entitled to a UCO email account.
- **University login could show a student, in principle.** UCO is an identity provider in SIR2, the Spanish academic federation run by RedIRIS. SIR2 recommends, but does not require, that universities send an affiliation attribute that can say "student".
- **An independent project is not ruled out of SIR2, but it needs an organisation behind it.** Service providers need not be affiliated to RedIRIS. They do need legal capacity, a signed agreement and manual approval. No public source says whether UCO would then release its students' attributes to wuolalt.

Email confirmation is the only route found that needs nobody's permission.

## Findings

### Email domain

| Question | Finding | Source |
|---|---|---|
| Is there a student domain? | No sign of one. The regulation covers students, teaching staff (PDI) and administrative staff (PTGAS) together, and names one mail domain, `@uco.es`. | [Reglamento 40/2023][r40], arts. 1 and 5.1 |
| What does a student address look like? | The login followed by `@uco.es`. | [Sciences new-student guide 2026-27][guide] |
| How does a student get one? | Automatically, at first enrolment. Activation needs a personal digital certificate, or showing ID in person. | [Reglamento 40/2023][r40], art. 1.3; [account notes][sigma] |
| Can the part before the `@` reveal a student? | Not reliably. A 2014 faculty handout gives a student pattern (degree code plus initials). The current regulation only says names come from an automated procedure. Only staff may request an alias. | [2014 handout][handout]; [Reglamento 40/2023][r40], arts. 2.1 and 9.4 |
| Is every `@uco.es` address a person? | No. Institutional posts have accounts too, and temporary outsiders (visiting staff, external collaborators) can get a personal one. | [Reglamento 40/2023][r40], arts. 1.2 and 1.5 |

### After a student leaves

- A student account is valid "until 31 March of the academic year + 2 years", and each enrolment extends it ([Reglamento 40/2023][r40], art. 4). So it stays alive for a long period after the last enrolment. The wording does not settle which calendar year it means.
- Holders with no remaining link are emailed "alternatives" near expiry (art. 4.3). The [mail FAQ][faq] says an account that is not renewed is cancelled, and that someone who returns can use the same account again.
- Registered Alumni have a right to "UCO identity: email account and ALUMNI card" ([Reglamento 47/2021][r47], art. 11.1.f, as amended in December 2023). Registration is a step the graduate must take (art. 6).
- UCO's 2024-25 management report says the Alumni card "enables keeping the institutional email" ([report][report], section 1.4.1.4).

### Login services

| Service | What is documented | Source |
|---|---|---|
| UCO single sign-on (SAML) | A SimpleSAMLphp identity provider serving both federations and local apps. The technical page dates from **September 2012**, so treat the detail as historical. | [UCO federation notes][fed] |
| SIR2 | UCO is on the current list of member identity providers. | [SIR2 members][members] |
| eduGAIN (international) | SIR2 identity providers take part by default unless they opt out. | [RedIRIS eduGAIN page][edugain] |
| OpenAthens (library) | Single sign-on for library resources, tied into UCO authentication. Limited to enrolled students and active staff. | [Library remote access][library]; [library guide][oa] |
| Microsoft 365 | Offered to enrolled students and active staff with an `@uco.es` address. It lapses when the link with UCO ends. | [UCO campus licence][ms] |
| OpenID Connect | A search engine has indexed a UCO login URL containing an `oidc/authorize` path for an app on `www.uco.es`. This suggests OIDC exists for in-house apps. The URL was not opened and no documentation was found. | Indirect evidence only |
| CAS, Google Workspace | No UCO documentation found for either. | None |

### Who may connect an application

**Through SIR2 or eduGAIN**

- "Participation as a service provider does not imply having to be affiliated to RedIRIS", but the joining procedure must be followed ([SIR2 requirements][req]).
- That page describes two kinds:
  - an external provider serving several institutions;
  - a provider that one member institution wants connected to its own identity provider. This kind depends on UCO wanting it.
- Every provider is approved manually. The process checks **legal capacity** and requires a signed agreement from an official representative ([registration practice statement][mrps], sections 3 and 5).
- The [sample terms][terms] ask for a technical contact, an administrative contact, the list of attributes wanted, data protection compliance, and either a recognised digital signature or a hand signature with the organisation's stamp.
- SAML2 is the recommended protocol ([joining procedure][join]).
- RedIRIS can accept or reject an application ([federation policy][policy], section 6.1; the published file is named "BORRADOR", draft).

So a project with no tie to UCO is not excluded by the published rules. An informal project with no legal entity does not obviously fit them. This is a reading of the documents, not an answer from RedIRIS.

**What the login would tell us**

- SIR2 marks `eduPersonAffiliation`, the attribute that separates student from staff, as **recommended**. Only a persistent pseudonymous identifier (`eduPersonTargetedID`) is marked **required** ([SIR2 attributes][attr]).
- The identity provider has to send the attributes a service asks for ([RedIRIS eduGAIN page][edugain]). Joining the federation therefore does not guarantee receiving "student".

**Directly with UCO**

No public procedure, form or policy was found for connecting a third-party app to UCO's login. The documented contact point is the user support centre, [cau.uco.es][faq].

**Through Microsoft sign-in**

- Any developer can register an app that accepts users from any Microsoft organisation, with no agreement with that organisation ([Microsoft: multitenant apps][mt]).
- Users can consent for themselves by default, but each organisation can restrict or disable that ([Microsoft: user consent][consent]). UCO's setting is not public.
- Microsoft warns never to use the `email` claim for authorisation ([Microsoft: ID token claims][claims]).
- Nothing found shows that this login would separate students from staff. It looks like a variant of the email check, not a stronger one.

## Not verified

- Whether UCO sends `eduPersonAffiliation`, with which values, and what it sends for Alumni.
- Whether UCO would release attributes to an independent service, and who at UCO decides.
- Whether RedIRIS would accept an individual or an informal open-source project. Its pages say "organisation" throughout.
- Whether UCO has opted out of eduGAIN.
- UCO's current login setup. The only detailed public description is from 2012.
- Whether UCO's Microsoft accounts are tied to its own login. The licence page says to use the institutional password, while a [2026-27 student guide][phil] describes creating a separate one.
- The exact end date of a student account, and whether the Alumni address is the same one the student had. The report's "keeping" suggests it is.
- Whether a student's login name is ever reassigned to someone else.

RedIRIS (through its [SIR2 contact page](https://www.rediris.es/sir2/contacto/)) and UCO's support centre could answer most of these. Neither was contacted.

## Implications for the domain model

Options, not decisions.

1. **What is being claimed?** The evidence supports different statements: "controls a `@uco.es` mailbox", "is a member of the UCO community", "is a current student". Email supports only the first firmly. The glossary could name the claim actually checked and avoid "student" where it is not proven.
2. **Who may contribute?**
   - a. Anyone with an account, with no university check.
   - b. Anyone who confirms a `@uco.es` address, which also lets in staff, some outsiders and some graduates.
   - c. Only current students, which no permission-free route can establish.
   - d. Anyone, with the confirmed affiliation shown or recorded separately.
3. **Does affiliation expire?** It could be a fact with a date ("confirmed on"), re-checked periodically, or permanent once confirmed. Re-checking email would still not prove enrolment.
4. **Where does the rule live?** If accepted email domains belong to University, a second university stays a matter of data. Some universities may use separate student domains, so the model could allow several domains per university, each with its own meaning.
5. **Keep the method separate from the result.** If the model records an affiliation and how it was confirmed, email could be used first and SIR2 added later without changing who may contribute.

[r40]: https://www.uco.es/servicios/informatica/images/documentos/reglamento_40_2023_cuentas_personales.pdf
[r47]: https://www.uco.es/pie/images/documentos/alumni/normativas/Reglamento47-2021_para_la_regulaci%C3%B3n_del_Programa_ALUMNI.pdf
[guide]: http://www.uco.es/organiza/centros/ciencias/images/documentos/2026-2027/Gu%C3%ADa%20de%20nuevo%20ingreso-curso%2026-27.pdf
[sigma]: https://www.uco.es/gestion/sigma/automatricula/inicio-auto/83-equipo-rectoral/306-aclaraciones-sobre-las-cuentas-de-usuario
[handout]: http://www.uco.es/users/fa2oscaa/archivos/informacion_alumnos.pdf
[faq]: https://www.uco.es/servicios/informatica/es/correo-preguntas-frecuentes
[report]: https://www.uco.es/organizacion/secretariageneral/images/doc/docs/Memorias/INFORME%20DE%20GESTION%2024-25.pdf
[fed]: https://www.uco.es/servicios/informatica/sistemas/doc_ccc/federacion_UCO/DescFederacionUco.html
[library]: https://www.uco.es/servicios/biblioteca/mi-cuenta-acceso-remoto
[oa]: https://biblioguias.uco.es/openathens
[ms]: https://www.gestion.uco.es/pub/portal-licencia-campus.html
[phil]: https://www.uco.es/filosofiayletras/images/documentos/26-27/GU%C3%8DA%20DE%20SUPERVIVENCIA%20DEL%20ESTUDIANTE%20DE%20LA%20FACULTAD%20DE%20FILOSOF%C3%8DA%20Y%20LETRAS%20202627(UCO).pdf
[members]: https://www.rediris.es/sir2/miembros/
[edugain]: https://www.rediris.es/sir2/eduGAIN/
[req]: https://www.rediris.es/sir2/requisitos/
[join]: https://www.rediris.es/sir2/procedimientos/SPs/SPs.html.es
[terms]: https://www.rediris.es/sir2/procedimientos/SPs/mm/SP-SIR2.pdf
[mrps]: https://www.rediris.es/sir2/politica/mm/en_IdentityFederation-Metadata-Registration-Practice-Statement-1.0.pdf
[policy]: https://www.rediris.es/sir2/politica/mm/es_IdentityFederationPolicySIR2v1.0-BORRADOR.pdf
[attr]: https://www.rediris.es/sir2/federacion/atributos
[mt]: https://learn.microsoft.com/en-us/entra/identity-platform/howto-convert-app-to-be-multi-tenant
[consent]: https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent
[claims]: https://learn.microsoft.com/en-us/entra/identity-platform/id-token-claims-reference
