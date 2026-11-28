'use strict';
/**
 * Runtime settings, editable from the dashboard.
 *
 * Three layers, highest wins:
 *   1. the schema default below
 *   2. the environment variable (bootstrap: what a fresh deploy starts with)
 *   3. the value the owner saved in the dashboard (stored in the Google Sheet)
 *
 * So .env still configures a new deploy, but day-to-day changes - owner number,
 * pickup hours, deposit handling, bot language - happen in the dashboard and
 * survive restarts without a redeploy.
 *
 * Secrets deliberately stay env-only. An API key written into a Google Sheet is
 * readable by anyone the sheet is ever shared with, and it would sit in the
 * sheet's revision history forever. The dashboard shows whether a secret is set,
 * never its value.
 */

const log = require('./log');
const db = require('./store/db');

const STATE_KEY = 'settings';

/**
 * type: string | text | number | boolean | enum
 * env:  environment variable used as the bootstrap default
 */
const SCHEMA = [
  // ── Bot ──────────────────────────────────────────────────────────────────
  {
    // Not shown in the settings form: the switch on the status page and the
    // /on and /off commands already control this, and a second control that
    // can disagree with the first is worse than no control.
    key: 'botEnabled', group: 'bot', type: 'boolean', default: true, hidden: true,
    label: { de: 'Bot aktiv', en: 'Bot active' },
  },
  {
    // The Studio's own on/off switch, independent from botEnabled above.
    // Without this, turning Party off from its status page would silence
    // Studio too (and vice versa) - the two numbers must be controllable
    // separately, same reasoning as studioOwnerWhatsapp/studioCalendarId.
    key: 'studioBotEnabled', group: 'studio', type: 'boolean', default: true, hidden: true, env: 'STUDIO_BOT_ENABLED',
    label: { de: 'Studio-Bot aktiv', en: 'Studio bot active' },
  },
  {
    key: 'botLanguage', group: 'bot', type: 'enum', default: 'dashboard',
    options: ['dashboard', 'auto', 'de', 'en'],
    optionLabels: {
      dashboard: { de: 'Wie das Dashboard (DE/EN oben) – zum Testen', en: 'Same as the dashboard (DE/EN switch) – for testing', pt: 'Igual ao painel – para teste' },
      auto: { de: 'Automatisch: Sprache des Kunden (Live-Betrieb)', en: 'Automatic: the customer\'s language (live use)', pt: 'Automático: idioma do cliente (uso real)' },
      de: { de: 'Immer Deutsch', en: 'Always German', pt: 'Sempre alemão' },
      en: { de: 'Immer Englisch', en: 'Always English', pt: 'Sempre inglês' },
    },
    label: { de: 'Sprache des Bots', en: 'Bot language', pt: 'Idioma do bot' },
    help: {
      de: 'dashboard: der Bot spricht die Sprache, die oben rechts (DE/EN) gewählt ist - zum Testen. auto: antwortet in der Sprache des Kunden (für den Live-Betrieb). de/en: immer diese Sprache.',
      en: 'dashboard: the bot speaks the language chosen top right (DE/EN) - for testing. auto: replies in the customer language (for live use). de/en: always that language.',
      pt: 'painel: o bot fala o idioma escolhido no canto superior (DE/EN) - para teste. auto: responde no idioma do cliente (uso real). de/en: sempre nesse idioma.',
    },
  },
  {
    key: 'takeoverPauseHours', group: 'bot', type: 'number', default: 12, min: 1, max: 168, hidden: true,
    env: 'TAKEOVER_PAUSE_HOURS',
    label: { de: 'Pause nach manueller Antwort (Std.)', en: 'Pause after a manual reply (hours)' },
    help: {
      de: 'Antwortet der Inhaber selbst im Chat, schweigt der Bot so lange in diesem Chat.',
      en: 'If the owner answers in a chat, the bot stays quiet in that chat for this long.',
    },
  },
  {
    key: 'ownerVoicePreview', group: 'bot', type: 'boolean', default: true, hidden: true,
    label: { de: 'Sprachbefehl: erst Vorschau zeigen', en: 'Voice command: show a preview first' },
    help: {
      de: 'Ein diktierter Text geht erst nach "ok" an den Kunden. Aus = sofort senden (Tippfehler der Spracherkennung gehen dann direkt raus).',
      en: 'A dictated reply goes to the customer only after "ok". Off = send at once (speech recognition mistakes then go straight out).',
    },
  },
  {
    key: 'maxMsgsPerChatPerHour', advanced: true, group: 'bot', type: 'number', default: 0, min: 0, max: 500, hidden: true,
    env: 'MAX_MSGS_PER_CHAT_PER_HOUR',
    label: { de: 'Max. Nachrichten pro Chat / Stunde', en: 'Max messages per chat / hour' },
    help: {
      de: '0 = kein Limit. Ein Limit schuetzt vor Schleifen und vor einem Kunden, der den OpenAI-Verbrauch hochtreibt.',
      en: '0 = no limit. A limit protects against loops and against one customer running up the OpenAI usage.',
    },
  },
  {
    key: 'typingMinMs', advanced: true, group: 'bot', type: 'number', default: 3000, min: 0, max: 15000, hidden: true,
    env: 'TYPING_MIN_MS',
    label: { de: 'Tippdauer min. (ms)', en: 'Typing delay min (ms)' },
    help: {
      de: 'Der Bot zeigt vorher "tippt..." - wirkt menschlicher und senkt das Sperr-Risiko.',
      en: 'The bot shows "typing..." first - looks human and lowers the ban risk.',
    },
  },
  {
    key: 'typingMaxMs', advanced: true, group: 'bot', type: 'number', default: 4000, min: 0, max: 30000, hidden: true,
    env: 'TYPING_MAX_MS',
    label: { de: 'Tippdauer max. (ms)', en: 'Typing delay max (ms)' },
  },

  // ── Contacts ─────────────────────────────────────────────────────────────
  {
    key: 'ownerWhatsapp', group: 'contacts', type: 'string', default: '', env: 'OWNER_WHATSAPP', hidden: true,
    placeholder: '41791234567',
    label: { de: 'WhatsApp des Inhabers', en: 'Owner WhatsApp number' },
    help: {
      de: 'Identifiziert den Inhaber fuer Befehle wie /status. International, z.B. 41791234567.',
      en: 'Identifies the owner for commands like /status. International, e.g. 41791234567.',
    },
  },
  {
    key: 'handoffPhone', group: 'contacts', type: 'string', default: '', env: 'HANDOFF_PHONE', hidden: true,
    label: { de: 'Telefon für Übergaben', en: 'Phone for handovers' },
    help: {
      de: 'Optional. Wird dem Kunden genannt, wenn ein Mensch übernehmen muss.',
      en: 'Optional. Given to the customer when a human has to take over.',
    },
  },

  {
    key: 'otherBusinessKeywords', group: 'bot', type: 'string', default: '',
    placeholder: 'hochzeitsplanung, eventplanung, catering',
    label: { de: 'Stichwörter für andere Betriebe', en: 'Keywords for other businesses', pt: 'Palavras-chave de outra empresa' },
    help: {
      de: 'Wenn dieselbe Nummer auch fuer einen anderen Betrieb genutzt wird: Nachrichten mit diesen Woertern beantwortet der Bot NICHT, sondern gibt sie weiter. Mit Komma trennen. Leer = aus.',
      en: 'If the same number is also used for another business: messages containing these words are NOT answered by the bot but handed to a human. Comma separated. Empty = off.',
      pt: 'Se o mesmo número também for usado por outra empresa: mensagens com estas palavras NÃO são respondidas pelo bot e vão para uma pessoa. Separadas por vírgula. Vazio = desligado.',
    },
  },
  {
    key: 'otherBusinessReplyDe', advanced: true, group: 'bot', type: 'string', hidden: true,
    default: 'Hoi! Hier bin ich nur fuer die Partydeko-Vermietung zustaendig. Deine Frage gebe ich direkt an jemanden aus dem Team weiter, du hoerst gleich von uns.',
    label: { de: 'Antwort bei anderem Betrieb (DE)', en: 'Reply for the other business (DE)' },
  },
  {
    key: 'otherBusinessReplyEn', advanced: true, group: 'bot', type: 'string', hidden: true,
    default: 'Hi! I only handle the party decoration rental here. I am passing your question to a colleague, you will hear from us shortly.',
    label: { de: 'Antwort bei anderem Betrieb (EN)', en: 'Reply for the other business (EN)' },
  },

  // ── Business rules ───────────────────────────────────────────────────────
  {
    // The owner's own description, in his own words. Before this existed the
    // only text he could enter was FAQ question/answer pairs, so there was no
    // way to say "this is who we are" without inventing a question for it -
    // and the bot, having nothing short to say, read out the whole price list
    // whenever someone asked what the business offers.
    key: 'aboutText', group: 'business', type: 'text', default: '',
    placeholder: 'Wir vermieten Partydekoration in Zürich. Abholung in Zürich, Rückgabe nach drei Tagen.',
    label: { de: 'Über den Betrieb (eigene Worte)', en: 'About the business (your own words)', pt: 'Sobre a empresa (com suas palavras)' },
    help: {
      de: 'Ein paar Zeilen in Ihren eigenen Worten. Der Bot benutzt genau diesen Text, wenn jemand fragt, was Sie anbieten - er zählt dann NICHT die ganze Liste auf. Keine Fragen und Antworten nötig, einfach schreiben.',
      en: 'A few lines in your own words. The bot uses exactly this text when someone asks what you offer - it does NOT read out the whole list. No question-and-answer needed, just write.',
      pt: 'Algumas linhas com as suas palavras. O bot usa exatamente este texto quando alguém pergunta o que você oferece - ele NÃO lê a lista inteira. Não precisa de pergunta e resposta, é só escrever.',
    },
  },
  {
    key: 'rentalDays', group: 'business', type: 'number', default: 3, min: 1, max: 30, hidden: true,
    env: 'RENTAL_DAYS',
    label: { de: 'Mietdauer (Tage)', en: 'Rental period (days)' },
    help: { de: 'Laut AGB: drei aufeinanderfolgende Tage.', en: 'Per the AGB: three consecutive days.' },
  },
  {
    key: 'returnDayOffset', advanced: true, group: 'business', type: 'number', default: 2, min: 1, max: 29, hidden: true,
    env: 'RETURN_DAY_OFFSET',
    label: { de: 'Rückgabe = Abholung + X Tage', en: 'Return = pickup + X days' },
    help: {
      de: '2 = Abholung Freitag, Rückgabe Sonntag (Abholtag zählt als Tag 1). 3 = Rückgabe Montag.',
      en: '2 = pickup Friday, return Sunday (pickup day counts as day 1). 3 = return Monday.',
    },
  },
  {
    key: 'closedWeekdays', group: 'business', type: 'string', default: 'sun', env: 'CLOSED_WEEKDAYS', hidden: true,
    placeholder: 'sun',
    label: { de: 'Ruhetage (keine Abholung/Rückgabe)', en: 'Closed days (no pickup or return)' },
    help: {
      de: 'z.B. "So" oder "So, Mo". Fällt die Rückgabe auf einen Ruhetag, verschiebt sie sich auf den nächsten offenen Tag (Abholung Freitag -> Rückgabe Montag). Leer = jeden Tag offen.',
      en: 'e.g. "sun" or "sun, mon". A return that falls on a closed day moves to the next open day (pickup Friday -> return Monday). Empty = open every day.',
    },
  },
  {
    key: 'bufferDays', group: 'business', type: 'number', default: 1, min: 0, max: 7, hidden: true,
    env: 'BUFFER_DAYS',
    label: { de: 'Puffertage nach Rückgabe', en: 'Buffer days after return' },
    help: {
      de: 'Tage zum Kontrollieren und Reinigen, bevor das Set wieder abgeholt werden kann.',
      en: 'Days for checking and cleaning before the set can go out again.',
    },
  },
  {
    key: 'defaultStock', group: 'business', type: 'number', default: 1, min: 1, max: 50, hidden: true,
    label: { de: 'Exemplare pro Set (Standard)', en: 'Copies per set (default)' },
    help: {
      de: 'Wie oft ein Set gleichzeitig vermietet werden kann. Einzelne Sets können abweichen.',
      en: 'How many times a set can be rented at once. Individual sets can differ.',
    },
  },
  {
    key: 'depositChf', group: 'business', type: 'number', default: 50, min: 0, max: 1000, hidden: true,
    env: 'DEPOSIT_CHF',
    label: { de: 'Kaution (CHF)', en: 'Deposit (CHF)' },
  },
  {
    key: 'lateFeeChf', group: 'business', type: 'number', default: 50, min: 0, max: 1000, hidden: true,
    env: 'LATE_FEE_CHF',
    label: { de: 'Verspätungsgebühr pro Tag (CHF)', en: 'Late fee per started day (CHF)' },
  },
  {
    key: 'depositMode', group: 'business', type: 'enum', default: 'separate', hidden: true,
    options: ['included', 'separate', 'manual'],
    optionLabels: {
      included: { de: 'Im Shop-Preis enthalten', en: 'Included in the shop price' },
      separate: { de: 'Separat zum Mietpreis (mit oder ohne Kautions-Produkt im Shop)', en: 'Separate from the rental price (with or without a deposit item in the shop)' },
      manual: { de: 'Bar bei der Abholung', en: 'Paid at pickup' },
    },
    label: { de: 'Wie wird die Kaution bezahlt?', en: 'How is the deposit paid?' },
    help: {
      de: 'included: im Shop-Preis enthalten. separate: eigenes Kautions-Produkt im Shop. manual: bei der Abholung.',
      en: 'included: already in the shop price. separate: its own deposit product. manual: at pickup.',
    },
  },
  {
    key: 'depositProductUrl', group: 'business', type: 'string', default: '', env: 'DEPOSIT_PRODUCT_URL', hidden: true,
    label: { de: 'Link zum Kautions-Produkt', en: 'Deposit product link' },
    help: {
      de: 'Optional. Gibt es im Shop ein Kautions-Produkt, hier den Link eintragen - der Bot schickt ihn dann mit. Leer: der Bot sagt, dass die Kaution dazukommt und ihr den Zahlungsweg mitteilt.',
      en: 'Optional. If the shop has a deposit item, paste its link - the bot then sends it. Empty: the bot says the deposit comes on top and that you will tell the customer how to pay it.',
    },
  },
  {
    key: 'pickupAddress', group: 'business', type: 'string', default: 'Langstrasse 175, 8004 Zürich (SBB-Bürogebäude, Erdgeschoss)', hidden: true,
    env: 'PICKUP_ADDRESS',
    label: { de: 'Abholadresse', en: 'Pickup address' },
  },
  {
    key: 'pickupHours', group: 'business', type: 'string', default: '', env: 'PICKUP_HOURS', hidden: true,
    placeholder: 'Mo-Fr 17:00-19:00, Sa 10:00-14:00',
    label: { de: 'Mögliche Abholzeiten', en: 'Possible pickup times' },
    help: {
      de: 'Leer lassen, wenn es keine festen Zeiten gibt - der Bot nennt dann keine.',
      en: 'Leave empty if there are no fixed times - the bot will then not name any.',
    },
  },

  // ── Shop ─────────────────────────────────────────────────────────────────
  {
    key: 'shopUrl', group: 'shop', type: 'string', default: 'https://partydekomiet.ch', env: 'SHOP_URL',
    label: { de: 'Shop-Adresse', en: 'Shop URL', pt: 'Endereço da loja' },
  },
  {
    key: 'catalogRefreshHours', advanced: true, group: 'shop', type: 'number', default: 6, min: 1, max: 168, hidden: true,
    env: 'CATALOG_REFRESH_HOURS',
    label: { de: 'Katalog neu laden alle (Std.)', en: 'Reload catalog every (hours)' },
  },

  // ── Calendar ─────────────────────────────────────────────────────────────
  {
    key: 'calendarId', group: 'calendar', type: 'string', default: '', env: 'GOOGLE_CALENDAR_ID', hidden: true,
    placeholder: 'xxxx@group.calendar.google.com',
    label: { de: 'Kalender-ID', en: 'Calendar ID' },
    help: {
      de: 'Aus den Kalender-Einstellungen bei Google. Siehe docs/GOOGLE_CALENDAR_SETUP.md.',
      en: 'From the calendar settings in Google. See docs/GOOGLE_CALENDAR_SETUP.md.',
    },
  },
  {
    key: 'blockedKeywords', advanced: true, group: 'calendar', type: 'string', default: 'blocked,geschlossen,ferien,closed,urlaub', hidden: true,
    label: { de: 'Stichwörter für Sperrtage', en: 'Keywords for blocked days' },
    help: {
      de: 'Ganztägige Termine mit einem dieser Wörter im Titel sperren alle Sets an dem Tag.',
      en: 'All-day events with one of these words in the title block every set that day.',
    },
  },

  // ── Studio (massage studio, second board on this dashboard) ────────────────
  {
    // Same field as aboutText above, for the Studio. Kept as its own key, not
    // shared: the two businesses must never describe each other, which is the
    // same separation customers/chats/faq already keep.
    key: 'studioAboutText', group: 'studio', type: 'text', default: '',
    placeholder: 'Wir sind ein Studio mit mehreren Professionals in Zürich. Termine nach Vereinbarung.',
    label: { de: 'Über das Studio (eigene Worte)', en: 'About the Studio (your own words)', pt: 'Sobre o Studio (com suas palavras)' },
    help: {
      de: 'Ein paar Zeilen in Ihren eigenen Worten - was das Studio ist und was es anbietet. Der Bot antwortet damit kurz, wenn jemand fragt "was bietet ihr an", statt alle Services und Preise aufzuzählen. Keine Fragen und Antworten nötig, einfach schreiben.',
      en: 'A few lines in your own words - what the Studio is and what it offers. The bot uses this to answer "what do you offer" briefly, instead of listing every service and price. No question-and-answer needed, just write.',
      pt: 'Algumas linhas com as suas palavras - o que é o Studio e o que ele oferece. O bot responde "o que vocês oferecem" com isto, de forma curta, em vez de listar todos os serviços e preços. Não precisa de pergunta e resposta, é só escrever.',
    },
  },
  {
    key: 'studioOwnerWhatsapp', group: 'studio', type: 'string', default: '', env: 'STUDIO_OWNER_WHATSAPP', hidden: true,
    placeholder: '41791234567',
    label: { de: 'WhatsApp des Inhabers (Studio)', en: 'Owner WhatsApp number (Studio)' },
    help: {
      de: 'Identifiziert den Inhaber fuer Befehle auf der Studio-Nummer.',
      en: 'Identifies the owner for commands on the Studio number.',
    },
  },
  {
    key: 'studioPriceGuard', group: 'studio', type: 'enum', default: 'warn', env: 'STUDIO_PRICE_GUARD', hidden: true,
    options: ['warn', 'block'],
    optionLabels: {
      warn: {
        de: 'Durchlassen und im Log vermerken',
        en: 'Let it through and note it in the log',
      },
      block: {
        de: 'Antwort zurueckhalten und an das Team uebergeben',
        en: 'Hold the reply back and hand over to the team',
      },
    },
    label: { de: 'Preise ausserhalb der Liste (Studio)', en: 'Prices outside the list (Studio)' },
    help: {
      de: 'Was passiert, wenn der Bot einen Preis nennt, der zu keinem aktiven Service gehoert. "Zurueckhalten" ist sicherer, blockiert aber auch richtige Antworten, solange die Serviceliste unvollstaendig ist.',
      en: 'What happens when the bot names a price that belongs to no active service. "Hold back" is safer, but it also blocks correct answers while the service list is incomplete.',
    },
  },
  {
    key: 'studioCalendarId', group: 'studio', type: 'string', default: '', env: 'STUDIO_CALENDAR_ID', hidden: true,
    placeholder: 'xxxx@group.calendar.google.com',
    label: { de: 'Kalender-ID (Studio)', en: 'Calendar ID (Studio)' },
    help: {
      de: 'Eigener Kalender fuer das Studio, getrennt vom PartyDekoMiet-Kalender.',
      en: 'Its own calendar for the Studio, separate from the PartyDekoMiet calendar.',
    },
  },
  {
    // Without these, an appointment was once booked for 00:00-01:00 at a studio
    // that works 10:00-13:00: the calendar was asked whether midnight was free,
    // and midnight is always free. This is the window the code enforces.
    key: 'studioOpenTime', group: 'studio', type: 'string', default: '10:00', env: 'STUDIO_OPEN_TIME',
    placeholder: '10:00',
    label: { de: 'Studio geöffnet ab', en: 'Studio opens at', pt: 'Studio abre às' },
    help: {
      de: 'Format 10:00. Vor dieser Zeit wird kein Termin angeboten und keiner angelegt. Wer abends arbeitet, traegt z.B. 20:00 und als Schliesszeit 02:00 ein - die Nacht wird korrekt erkannt.',
      en: 'Format 10:00. No appointment is offered or created before this time. For evening work enter e.g. 20:00 with a closing time of 02:00 - a window across midnight is understood.',
      pt: 'Formato 10:00. Antes deste horário nenhum agendamento é oferecido nem criado. Para trabalho à noite coloque por exemplo 20:00 e fechamento às 02:00 - a virada da meia-noite é entendida.',
    },
  },
  {
    key: 'studioCloseTime', group: 'studio', type: 'string', default: '22:00', env: 'STUDIO_CLOSE_TIME',
    placeholder: '22:00',
    label: { de: 'Studio geschlossen ab', en: 'Studio closes at', pt: 'Studio fecha às' },
    help: {
      de: 'Format 22:00. Ein Termin muss VOR dieser Zeit zu Ende sein, nicht nur anfangen.',
      en: 'Format 22:00. An appointment must finish before this time, not merely start before it.',
      pt: 'Formato 22:00. O agendamento precisa TERMINAR antes deste horário, não apenas começar.',
    },
  },
  {
    key: 'studioMinNoticeHours', group: 'studio', type: 'number', default: 1, min: 0, max: 168, env: 'STUDIO_MIN_NOTICE_HOURS',
    label: { de: 'Mindestvorlauf für Termine (Std.)', en: 'Minimum notice for appointments (hours)', pt: 'Antecedência mínima para agendar (horas)' },
    help: {
      de: 'Ein Termin kann nicht kuerzer vorher gebucht werden.',
      en: 'An appointment cannot be booked with less notice than this.',
      pt: 'Não é possível agendar com menos antecedência do que isto.',
    },
  },
  {
    key: 'studioBufferMin', group: 'studio', type: 'number', default: 15, min: 0, max: 180, env: 'STUDIO_BUFFER_MIN',
    label: { de: 'Pufferzeit zwischen Terminen (Min.)', en: 'Buffer time between appointments (minutes)', pt: 'Intervalo entre agendamentos (minutos)' },
    help: {
      de: 'Zeit zum Wechseln, bevor derselbe Ort/dieselbe Person den naechsten Termin annehmen kann.',
      en: 'Time to change over before the same location/person can take the next appointment.',
      pt: 'Tempo para a troca antes que o mesmo endereço ou a mesma pessoa possa receber o próximo agendamento.',
    },
  },
  {
    key: 'studioPaymentMode', group: 'studio', type: 'enum', default: 'onsite', env: 'STUDIO_PAYMENT_MODE',
    options: ['onsite', 'advance'],
    optionLabels: {
      onsite: { de: 'Vor Ort', en: 'On site', pt: 'No local' },
      advance: { de: 'Im Voraus', en: 'In advance', pt: 'Antecipado' },
    },
    label: { de: 'Zahlung (Studio)', en: 'Payment (Studio)', pt: 'Pagamento (Studio)' },
  },
  {
    key: 'studioCancellationRule', group: 'studio', type: 'string', default: '', env: 'STUDIO_CANCELLATION_RULE',
    label: { de: 'Stornierungsregel (Studio)', en: 'Cancellation rule (Studio)', pt: 'Regra de cancelamento (Studio)' },
    help: {
      de: 'Z.B. "Bis 2 Stunden vorher kostenlos stornierbar". Leer = der Bot nennt keine Regel.',
      en: 'E.g. "Free cancellation up to 2 hours before". Empty = the bot names no rule.',
      pt: 'Ex.: "Cancelamento gratuito até 2 horas antes". Vazio = o bot não menciona nenhuma regra.',
    },
  },
  {
    key: 'studioConfirmationExample', advanced: true, group: 'studio', type: 'string', default: '', env: 'STUDIO_CONFIRMATION_EXAMPLE', hidden: true,
    label: { de: 'Beispiel-Bestätigung (Studio)', en: 'Example confirmation message (Studio)' },
    help: {
      de: 'Ein Beispiel, wie das Team normalerweise einen Termin bestaetigt. Der Bot uebernimmt diesen Ton.',
      en: 'An example of how the team normally confirms an appointment. The bot matches this tone.',
    },
  },
  {
    key: 'studioBlockedKeywords', advanced: true, group: 'studio', type: 'string', default: 'blocked,geschlossen,ferien,closed,urlaub', env: 'STUDIO_BLOCKED_KEYWORDS', hidden: true,
    label: { de: 'Stichwörter für Sperrtage (Studio)', en: 'Keywords for blocked days (Studio)' },
  },

  // ── Dashboard ────────────────────────────────────────────────────────────
  {
    key: 'dashboardLanguage', group: 'dashboard', type: 'enum', default: 'de', options: ['de', 'en', 'pt'],
    optionLabels: {
      de: { de: 'Deutsch', en: 'German', pt: 'Alemão' },
      en: { de: 'Englisch', en: 'English', pt: 'Inglês' },
      // The owner reads Portuguese rather than German, and each professional
      // picks her own: the language is per person, not per system.
      pt: { de: 'Portugiesisch', en: 'Portuguese', pt: 'Português' },
    },
    label: { de: 'Sprache des Dashboards', en: 'Dashboard language', pt: 'Idioma do painel' },
  },
];

const BY_KEY = new Map(SCHEMA.map((s) => [s.key, s]));

let overrides = {};
const listeners = [];

function envDefault(def) {
  if (!def.env) return undefined;
  const raw = process.env[def.env];
  if (raw === undefined || raw === '') return undefined;
  return coerce(def, raw);
}

function coerce(def, raw) {
  switch (def.type) {
    case 'number': {
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    }
    case 'boolean':
      return typeof raw === 'boolean' ? raw : /^(1|true|yes|on)$/i.test(String(raw));
    case 'enum':
      return def.options.includes(String(raw)) ? String(raw) : undefined;
    default:
      return String(raw);
  }
}

/**
 * Settings that hold a WhatsApp number. Both businesses are listed on purpose:
 * a typo in either means the owner is not recognised when he writes to his own
 * bot, and nothing says so.
 *
 * These two no longer decide where alerts go - that is the connected number -
 * so they are off the form and kept only to recognise the owner's messages
 * when he writes from a different phone.
 */
const SINGLE_NUMBER_KEYS = new Set(['ownerWhatsapp', 'studioOwnerWhatsapp']);

/** @returns {{ok:true,value:any}|{ok:false,error:string}} */
function validate(def, raw) {
  const value = coerce(def, raw);
  if (value === undefined) return { ok: false, error: `${def.key}: invalid value` };
  if (def.type === 'number') {
    if (def.min !== undefined && value < def.min) return { ok: false, error: `${def.key}: minimum is ${def.min}` };
    if (def.max !== undefined && value > def.max) return { ok: false, error: `${def.key}: maximum is ${def.max}` };
  }
  // Phone numbers are cleaned rather than rejected: people paste "+41 79 123 45 67"
  // and a dashboard that refuses that over a plus sign is just annoying. Only a
  // number that cannot be a phone number at all is an error.
  // Both businesses, not just PartyDekoMiet: the Studio's own fields were not
  // checked at all, so a mistyped number saved without complaint and then
  // silently dropped at send time - an appointment request reaching nobody,
  // with the dashboard showing a number that looks fine.
  if (SINGLE_NUMBER_KEYS.has(def.key) && value) {
    const digits = String(value).replace(/[^0-9]/g, '');
    if (!/^[0-9]{8,15}$/.test(digits)) {
      return { ok: false, error: `${def.key}: not a valid international number (8-15 digits)` };
    }
    return { ok: true, value: digits };
  }
  return { ok: true, value };
}

/** Loads saved overrides from storage. Call after db.init(). */
function load() {
  try {
    const row = db.get('state', STATE_KEY);
    overrides = row?.value ? JSON.parse(row.value) : {};
  } catch (err) {
    log.warn(`Could not read saved settings, using defaults: ${err.message}`);
    overrides = {};
  }
  log.info(`Settings loaded (${Object.keys(overrides).length} saved overrides)`);
  return all();
}

function get(key) {
  const def = BY_KEY.get(key);
  if (!def) throw new Error(`Unknown setting: ${key}`);
  if (Object.prototype.hasOwnProperty.call(overrides, key)) return overrides[key];
  const fromEnv = envDefault(def);
  return fromEnv !== undefined ? fromEnv : def.default;
}

function all() {
  const out = {};
  for (const def of SCHEMA) out[def.key] = get(def.key);
  return out;
}

/** Schema for the dashboard, with the current value and where it came from. */
/** Schema for the settings form. Hidden entries are still settable by the API. */
function describe() {
  return SCHEMA.filter((def) => !def.hidden).map((def) => ({
    key: def.key,
    group: def.group,
    type: def.type,
    options: def.options,
    optionLabels: def.optionLabels,
    advanced: Boolean(def.advanced),
    label: def.label,
    help: def.help,
    placeholder: def.placeholder,
    min: def.min,
    max: def.max,
    value: get(def.key),
    source: Object.prototype.hasOwnProperty.call(overrides, def.key)
      ? 'dashboard'
      : envDefault(def) !== undefined
        ? 'env'
        : 'default',
  }));
}

/**
 * Validates and saves a patch. All-or-nothing: one bad value saves nothing.
 * @returns {{ok:boolean, errors?:string[], changed?:string[]}}
 */
async function update(patch) {
  const errors = [];
  const accepted = {};

  for (const [key, raw] of Object.entries(patch || {})) {
    const def = BY_KEY.get(key);
    if (!def) {
      errors.push(`Unknown setting: ${key}`);
      continue;
    }
    const res = validate(def, raw);
    if (!res.ok) errors.push(res.error);
    else accepted[key] = res.value;
  }

  // Cross-field checks
  const next = { ...all(), ...accepted };
  if (next.typingMinMs > next.typingMaxMs) {
    errors.push('typingMinMs must not be larger than typingMaxMs');
  }
  if (next.returnDayOffset >= next.rentalDays + 1) {
    // pickup+offset should stay inside a sensible rental length
    if (next.returnDayOffset > next.rentalDays) {
      errors.push('returnDayOffset must not be larger than rentalDays');
    }
  }

  if (errors.length) return { ok: false, errors };

  const changed = Object.keys(accepted).filter((k) => get(k) !== accepted[k]);
  overrides = { ...overrides, ...accepted };
  db.put('state', { key: STATE_KEY, value: JSON.stringify(overrides) });
  await db.flush();

  if (changed.length) {
    log.info(`Settings changed: ${changed.join(', ')}`);
    for (const fn of listeners) {
      try {
        fn(changed, all());
      } catch (err) {
        log.error(`Settings listener failed: ${err.message}`);
      }
    }
  }
  return { ok: true, changed };
}

/** Removes a dashboard override so the env / default value applies again. */
async function reset(key) {
  if (!BY_KEY.has(key)) return { ok: false, errors: [`Unknown setting: ${key}`] };
  delete overrides[key];
  db.put('state', { key: STATE_KEY, value: JSON.stringify(overrides) });
  await db.flush();
  log.info(`Setting reset to default: ${key}`);
  return { ok: true };
}

function onChange(fn) {
  listeners.push(fn);
}

module.exports = { SCHEMA, load, get, all, describe, update, reset, onChange, _validate: validate };
