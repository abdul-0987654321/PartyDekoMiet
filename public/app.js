/**
 * Shared dashboard code: translations, navigation, small helpers.
 *
 * The dashboard language is a saved setting, but a per-browser override is kept
 * in localStorage so the developer can read it in English while the client's
 * dashboard stays German.
 */

const T = {
  de: {
    nav_status: 'Status', nav_settings: 'Einstellungen', nav_whatsapp: 'WhatsApp', nav_bookings: 'Buchungen',
    nav_calendar: 'Kalender',
    roster_title: 'Wer ist gerade im Termin', roster_busy: 'Besetzt', roster_free: 'Frei',
    roster_since: 'seit', roster_set_busy: 'Auf besetzt setzen', roster_set_free: 'Auf frei setzen',
    roster_no_number: 'keine eigene Nummer',
    cal_title: 'Kalender', cal_block: 'Zeit blockieren', cal_free: 'Nichts an diesem Tag.',
    cal_allday: 'Ganzer Tag', cal_date: 'Datum', cal_whole_day: 'Ganzer Tag',
    cal_whole_day_help: 'Den ganzen Tag blockieren', cal_from_to: 'Von – bis',
    cal_note: 'Notiz', cal_note_ph: 'z.B. Ferien, privat, geschlossen',
    cal_unblock_confirm: 'Diese Blockierung aufheben?',
    cal_src_here: 'Die Termine liegen hier im Dashboard - Google Calendar wird nicht gebraucht.',
    cal_src_google: 'Die Termine liegen in deinem Google Calendar.',
    cal_use_local: 'Auf Dashboard-Kalender umstellen',
    cal_use_local_confirm: 'Kuenftige Termine im Dashboard statt in Google Calendar fuehren? Bereits bestehende Google-Eintraege bleiben dort.',
    cal_use_local_done: 'Erledigt - der Kalender laeuft jetzt hier im Dashboard.',
    cal_intro: 'Alle Termine und blockierte Zeiten. Was hier steht, sieht auch der Bot - er bietet belegte Zeiten nicht an.',
    st_pending: 'Offen', st_confirmed: 'Bestätigt',
    nav_more: 'Mehr',
    nav_numbers: 'Nummern',
    biz_pick: 'Nummer wählen',
    n_intro: 'Jede Professional kann eine eigene WhatsApp-Nummer haben. Kundinnen und Kunden schreiben ihr direkt, und sie sieht nur ihre eigenen Chats und Termine.',
    n_name: 'Name der Nummer',
    n_name_help: 'So heisst das Gerät auf ihrem Telefon unter "Verknüpfte Geräte". Am besten ihr Vorname.',
    n_for: 'Gehört zu',
    n_for_none: 'Noch niemandem zugeordnet',
    n_for_help: 'Der Bot auf dieser Nummer spricht nur über sie und über die Services, die alle anbieten.',
    n_alerts_here: 'Benachrichtigungen gehen an das Handy, mit dem diese Nummer verbunden ist.',
    n_alerts_offline: 'Benachrichtigungen gehen an das Handy, mit dem diese Nummer verbunden ist - sobald sie verbunden ist.',
    n_left: '{used} von {max} Nummern vergeben. Noch {left} frei.',
    n_full: 'Alle {max} Nummern sind vergeben. Zum Hinzufügen zuerst eine entfernen.',
    n_connect: 'Verbinden',
    n_open: 'QR-Code öffnen',
    n_connected: 'Verbunden',
    n_offline: 'Nicht verbunden',
    n_builtin: 'Fest eingebaut',
    n_none: 'Noch keine eigene Nummer für eine Professional.',
    n_delete_confirm: 'Diese Nummer entfernen? Die Verbindung wird getrennt und die Anmeldung gelöscht. Chats bleiben erhalten.',
    tech_details: 'Technische Angaben',
    logout: 'Abmelden', save: 'Speichern', saving: 'Speichert…', saved: 'Gespeichert', reset: 'Zurücksetzen',
    refresh: 'Aktualisieren', loading: 'Lädt…', none: 'keine', yes: 'ja', no: 'nein',
    unreachable: 'Server nicht erreichbar.',
    bot: 'Bot', whatsapp: 'WhatsApp', storage: 'Speicher (Google Sheet)', pending_writes: 'Offene Schreibvorgänge',
    last_saved: 'Zuletzt gespeichert', started: 'Gestartet', memory: 'Speicher', catalog: 'Katalog', calendar: 'Kalender',
    model: 'KI-Modell', openai_key: 'OpenAI-Schlüssel', knowledge: 'Wissensbasis', owner_number: 'Inhaber-Nummer',
    paused_chats: 'Pausierte Chats', products: 'Produkte', never: 'noch nie',
    ready: 'bereit', starting: 'startet…', connected: 'verbunden', set: 'gesetzt', missing: 'fehlt',
    not_wired: 'noch nicht angebunden', not_configured: 'noch nicht eingerichtet', error: 'Fehler',
    g_bot: 'Bot-Verhalten', g_contacts: 'Kontakte', g_business: 'Betrieb', g_shop: 'Shop',
    g_calendar: 'Kalender', g_studio: 'Studio', g_dashboard: 'Dashboard',
    src_env: 'aus .env', src_dashboard: 'hier geändert', src_default: 'Standard',
    settings_intro: 'Nur das, was im Betrieb wirklich geändert wird. Änderungen gelten sofort, ohne neuen Deploy. Alles Technische - Regeln, Adressen, Kalender, Schlüssel - wird in Render gesetzt.',
    qr_title: 'WhatsApp verbinden', qr_scan: 'QR-Code mit WhatsApp scannen: Einstellungen → Verknüpfte Geräte → Gerät verknüpfen.',
    qr_wait: 'Warte auf QR-Code…', qr_connected: 'Verbunden. Kein QR-Code nötig.',
    wa_blocked: 'Blockiert', qr_blocked: 'WhatsApp hat mehrere Verbindungsversuche in Folge abgelehnt. Automatische Versuche wurden gestoppt, damit die Nummer nicht weiter auffällt. Ein paar Stunden warten, dann unten auf „Verbinden" klicken.',
    connect: 'Verbinden', relink: 'Neu verknüpfen (neuer QR)', relink_confirm: 'Wirklich abmelden? Es wird ein neuer QR-Code nötig.',
    no_bookings: 'Noch keine Buchungsanfragen.',
    b_id: 'Nr.', b_status: 'Status', b_customer: 'Kunde', b_product: 'Set', b_pickup: 'Abholung', b_return: 'Rückgabe', b_created: 'Erstellt',
    b_today: 'Heute', b_tomorrow: 'Morgen', b_past: 'Vorbei',
    cal_hint: 'Kalender teilen mit:', copy: 'Kopieren', copied: 'Kopiert ✓',
    g_calendar_access: 'Kalender-Zugang',
    alerts_where_title: 'Wohin gehen die Benachrichtigungen',
    alerts_where_to: 'Gehen an',
    alerts_where_help: 'Das ist das Handy, mit dem diese Nummer verbunden ist. Es gibt nichts einzutragen: wer den QR-Code scannt, bekommt die Benachrichtigungen. Sie erscheinen im eigenen WhatsApp-Chat ("Nachricht an mich").',
    alerts_where_offline: 'Diese Nummer ist nicht verbunden, deshalb gehen gerade keine Benachrichtigungen raus. Verbinde sie auf der Seite Nummern.',
    cal_not_ready: 'Kalender-Zugang ist noch nicht eingerichtet (GOOGLE_SERVICE_ACCOUNT_JSON_B64 fehlt in Render). Bitte den Entwickler fragen.',
    cal_steps: '1) Neuen Google-Kalender erstellen (calendar.google.com). 2) Einstellungen und Freigabe → Für bestimmte Personen freigeben → diese Adresse einfügen → Berechtigung «Termine ändern» wählen → Senden. 3) Weiter unten unter «Kalender integrieren» die Kalender-ID kopieren und weitergeben - sie wird in Render eingetragen (GOOGLE_CALENDAR_ID für PartyDekoMiet, STUDIO_CALENDAR_ID für das Studio).',
    nav_chats: 'Chats', tab_qr: 'QR-Code', tab_pair: 'Mit Nummer',
    pair_title: 'Mit Telefonnummer verbinden',
    pair_hint: 'Nummer des Bot-Telefons eingeben (international, ohne +). Dann am Telefon: WhatsApp → Einstellungen → Verknüpfte Geräte → Gerät verknüpfen → «Stattdessen mit Telefonnummer verknüpfen».',
    pair_btn: 'Code anfordern', pair_wait: 'Code wird angefordert…',
    pair_enter: 'Diesen Code am Telefon eingeben:', pair_cancel: 'Abbrechen',
    chat_none: 'Noch keine Chats.', chat_pick: 'Links einen Chat auswählen.',
    chat_send: 'Senden', chat_ph: 'Nachricht schreiben…',
    chat_paused: 'Bot pausiert', chat_back: 'Zurück',
    chat_sent_note: 'Wenn du hier schreibst, pausiert der Bot in diesem Chat.',
    resume_bot: 'Bot wieder aktivieren',
    nav_test: 'Testen', test_intro: 'Mit dem echten Bot schreiben, ohne WhatsApp. Kunden sehen davon nichts.',
    test_try: 'Schnell ausprobieren:', test_who: 'Test-Kunde', test_sub: 'nur zum Testen, kein echter Chat',
    test_reset: 'Neu starten', test_tools: 'Benutzte Werkzeuge',
    test_blocked: 'Antwort von den Regeln blockiert', test_handoff: 'wird an einen Menschen weitergegeben',
    test_other: 'anderer Betrieb – weitergegeben',
    hero_on: 'Bot ist aktiv', hero_off: 'Bot ist ausgeschaltet',
    hero_on_sub: 'Kunden bekommen automatisch Antworten.',
    hero_off_sub: 'Nachrichten werden gelesen, aber nicht beantwortet.',
    hero_nowa: 'WhatsApp nicht verbunden',
    hero_nowa_sub: 'Zuerst das Telefon verknüpfen, dann antwortet der Bot.',
    hero_boot: 'Startet…', hero_boot_sub: 'Einen Moment, der Bot fährt hoch.',
    q_test: 'Bot testen', q_chats: 'Chats lesen', q_book: 'Buchungen', q_appt: 'Termine', q_set: 'Einstellungen',
    link_wa: 'Jetzt verknüpfen', problems: 'Zu erledigen', all_good: 'Alles eingerichtet.',
    fix_sheet: 'Google Sheet verbinden (SHEET_SECRET)',
    fix_key: 'OpenAI-Schlüssel eintragen',
    fix_cal: 'Kalender einrichten',
    fix_owner: 'Inhaber-Nummer eintragen',
    fix_wa: 'WhatsApp-Telefon verknüpfen',
    fix_ai: 'OpenAI-Schlüssel wird abgelehnt – neuen Schlüssel in Render setzen',
    ai_ok: 'antwortet', ai_bad: 'Fehler',
    b_action: 'Status ändern', b_confirm: 'Bestätigen', b_cancel: 'Stornieren', b_pending: 'Zurück auf offen',
    b_confirm_q: 'Zahlung ist eingegangen? Die Buchung wird auf CONFIRMED gesetzt.',
    b_cancel_q: 'Buchung stornieren? Der Kalendereintrag wird gelöscht und die Tage werden wieder frei.',
    b_clear: 'Stornierte löschen ({n})',
    b_clear_q: '{n} stornierte Einträge endgültig löschen? Offene und bestätigte Termine bleiben unberührt.',
    b_cal_warn: 'Buchung geändert, aber der Kalender konnte nicht aktualisiert werden:',
    last_skip: 'Zuletzt nicht beantwortet',
    sk_paused: 'Chat pausiert', sk_bot_off: 'Bot ausgeschaltet',
    sk_rate_limit: 'Stundenlimit', sk_no_agent: 'kein OpenAI-Schlüssel',
    b_intro: 'Neue Anfragen sind offen, bis die Zahlung im Shop eingegangen ist. Dann auf «Bestätigen» tippen.',
    b_f_open: 'Offen', b_f_conf: 'Bestätigt', b_f_canc: 'Storniert', b_f_all: 'Alle',
    b_s_pending: 'Offen', b_s_confirmed: 'Bestätigt', b_s_cancelled: 'Storniert',
    b_open_chat: 'Chat öffnen',
    s_adv: 'Erweitert', s_unsaved: 'Ungespeicherte Änderungen',

    biz_party: 'PartyDeko', biz_studio: 'Studio',
    lb_ok: 'OK', lb_yes: 'Ja, weiter', lb_cancel: 'Abbrechen',
    setup: 'Einrichtung', setup_done_title: 'Einrichtung abgeschlossen', su_optional: '(optional)',
    su_location: 'Standort anlegen',
    su_service: 'Services mit Dauer und Preis anlegen',
    su_details: 'Bei jedem Service eintragen, was er beinhaltet',
    su_pro: 'Professionals anlegen',
    su_photo: 'Fotos hochladen',
    su_hours: 'Kalender verbinden',
    su_alert: 'Nummer für Benachrichtigungen eintragen',
    su_wa: 'WhatsApp-Nummer verknuepfen',
    su_faq: 'Haeufige Fragen beantworten',
    nav_faq: 'Fragen & Antworten',
    empty_add: 'Jetzt anlegen',
    no_locations_yet: 'Noch kein Standort angelegt.',
    no_services_yet: 'Noch kein Service angelegt.',
    pick_none: 'Noch keine vorhanden',
    add_first: 'Zuerst anlegen',
    chat_search: 'Suchen', chat_no_match: 'Nichts gefunden.',
    chat_f_all: 'Alle', chat_f_waiting: 'Wartet', chat_f_paused: 'Pausiert',
    chat_f_empty: 'Hier ist gerade nichts.', chat_msgs: 'Nachrichten',
    chat_delete: 'Verlauf löschen',
    chat_delete_q: 'Den gespeicherten Verlauf mit {who} löschen? Das betrifft nur dieses Dashboard - auf WhatsApp bleibt die Unterhaltung bestehen.',
    l_no_address: 'Adresse fehlt',
    s_missing: 'Fehlt noch:',
    s_m_price: 'Preis', s_m_duration: 'Dauer', s_m_notes: 'Beschreibung', s_m_photo: 'Bild',
    s_photo_help: 'Ein Bild zu diesem Service - der Raum, die Liege, ein Beispiel. Der Bot schickt es mit, wenn jemand nach diesem Service fragt. Kein Foto einer Person: das gehört auf ihr eigenes Profil.',
    p_no_location: 'Kein Standort', p_no_photo: 'Kein Foto',
    p_gallery_help: 'Mehrere Bilder möglich. Das erste ist das Hauptbild – das schickt der Assistent, wenn er eines schickt.',
    photo_main: 'Hauptbild', photo_make_main: 'Als Hauptbild',
    photo_delete_q: 'Dieses Bild entfernen? Die Datei bleibt in Ihrem Google Drive.',
    l_photo_help: 'Ein Bild des Eingangs, damit Kunden die Tür finden.',
    her_number: 'Diese Nummer gehört ihr',
    s_notes_help: 'Was dieser Service beinhaltet. Genau das erzaehlt der Bot, wenn ein Kunde nach Details fragt - bleibt das Feld leer, sagt er, dass er dazu nichts weiss.',
    f_intro: 'Eigene Fragen und Antworten. Der Bot benutzt sie woertlich - er formuliert sie nicht um.',
    no_faq: 'Noch keine Fragen hinterlegt.',
    f_question: 'Frage des Kunden', f_answer_de: 'Antwort (Deutsch)', f_answer_en: 'Antwort (Englisch)',
    f_q_help: 'Worum es geht, in den Worten eines Kunden. Z.B. "Habt ihr Parkplaetze?"',
    f_a_help: 'Eine Sprache reicht - die andere wird dann auch damit beantwortet.',
    nav_appointments: 'Termine', nav_professionals: 'Professionals', nav_services: 'Services', nav_locations: 'Standorte',
    add: 'Hinzufügen', edit: 'Bearbeiten', delete: 'Löschen', delete_confirm: 'Wirklich löschen?',
    active: 'Aktiv', inactive: 'Inaktiv', name: 'Name', photo: 'Foto', upload_photo: 'Foto hochladen',
    p_age: 'Alter', p_languages: 'Sprachen (Komma-getrennt)', p_lang_short: 'Sprachen', p_hours: 'Arbeitszeiten', p_location: 'Standort', p_address: 'Adresse',
    p_whatsapp: 'WhatsApp-Nummer', p_no_number: 'keine',
    p_whatsapp_help: 'Ihre eigene Nummer. Sie bekommt dann jede Anfrage für sie und kann mit J bestätigen oder mit N absagen. Leer = sie bekommt nichts.',
    p_location_help: 'Einfach eintippen. Ein neuer Standort wird angelegt, ein bekannter wiederverwendet.',
    p_location_ph: 'z.B. Studio Zürich',
    p_none_lang: 'keine', p_none_hours: 'noch nicht eingetragen',
    // Three pages, three different things, and it was never written down which
    // is which. Each intro now says what the page is FOR and how it hangs
    // together with the other two.
    p_intro: 'Wer Termine annimmt: Name, Sprachen, Foto, Arbeitszeiten und der Standort, an dem sie arbeitet. Jede Person kann eine eigene WhatsApp-Nummer bekommen (Seite "Nummern").',
    no_professionals: 'Noch keine Professionals angelegt.',
    s_name: 'Service', s_for: 'Für', s_for_all: 'Alle Professionals', s_duration: 'Dauer (Min.)', s_price: 'Preis (CHF)', s_notes: 'Hinweise',
    s_intro: 'Was angeboten wird, wie lange es dauert und was es kostet. Der Bot darf nur diese Services und nur diese Preise nennen. "Alle Professionals" = jede bietet es an; eine Person ausgewählt = nur sie.',
    s_g_all: 'Für alle Professionals', s_g_own: 'Nur bei dieser Person',
    no_services: 'Noch keine Services angelegt.',
    l_name: 'Standort', l_address: 'Adresse',
    l_intro: 'Die Adressen, an denen gearbeitet wird. Jede Professional wird einem Standort zugeordnet; der Bot nennt dem Kunden diese Adresse.',
    no_locations: 'Noch keine Standorte angelegt.',
    appt_intro: 'Neue Anfragen sind offen, bis das Team sie bestätigt.',
    a_professional: 'Professional', a_service: 'Service', a_date: 'Datum', a_time: 'Zeit',
    no_appointments: 'Noch keine Terminanfragen.',
    save_err: 'Konnte nicht gespeichert werden',
  },
  en: {
    nav_status: 'Status', nav_settings: 'Settings', nav_whatsapp: 'WhatsApp', nav_bookings: 'Bookings',
    nav_calendar: 'Calendar',
    roster_title: 'Who is with a client', roster_busy: 'Busy', roster_free: 'Free',
    roster_since: 'since', roster_set_busy: 'Mark busy', roster_set_free: 'Mark free',
    roster_no_number: 'no own number',
    cal_title: 'Calendar', cal_block: 'Block time', cal_free: 'Nothing on this day.',
    cal_allday: 'All day', cal_date: 'Date', cal_whole_day: 'Whole day',
    cal_whole_day_help: 'Block the whole day', cal_from_to: 'From – to',
    cal_note: 'Note', cal_note_ph: 'e.g. holiday, private, closed',
    cal_unblock_confirm: 'Remove this block?',
    cal_src_here: 'Appointments live here in the dashboard - Google Calendar is not needed.',
    cal_src_google: 'Appointments live in your Google Calendar.',
    cal_use_local: 'Switch to the dashboard calendar',
    cal_use_local_confirm: 'Keep future appointments in the dashboard instead of Google Calendar? Existing Google entries stay where they are.',
    cal_use_local_done: 'Done - the calendar now runs here in the dashboard.',
    cal_intro: 'Every appointment and every blocked time. What is here is what the bot sees - it never offers a time that is taken.',
    st_pending: 'Pending', st_confirmed: 'Confirmed',
    nav_more: 'More',
    nav_numbers: 'Numbers',
    biz_pick: 'Choose a number',
    n_intro: 'Each professional can have her own WhatsApp number. Clients write to her directly, and she sees only her own chats and appointments.',
    n_name: 'Name of this number',
    n_name_help: 'What the device is called on her phone under "Linked devices". Her first name works best.',
    n_for: 'Belongs to',
    n_for_none: 'Not assigned to anyone yet',
    n_for_help: 'The bot on this number talks about her only, plus the services everyone offers.',
    n_alerts_here: 'Alerts go to the phone this number is connected on.',
    n_alerts_offline: 'Alerts go to the phone this number is connected on - once it is connected.',
    n_left: '{used} of {max} numbers used. {left} left.',
    n_full: 'All {max} numbers are in use. Remove one to add another.',
    n_connect: 'Connect',
    n_open: 'Open QR code',
    n_connected: 'Connected',
    n_offline: 'Not connected',
    n_builtin: 'Built in',
    n_none: 'No separate number for a professional yet.',
    n_delete_confirm: 'Remove this number? It will be disconnected and its login deleted. Chats are kept.',
    tech_details: 'Technical details',
    logout: 'Log out', save: 'Save', saving: 'Saving…', saved: 'Saved', reset: 'Reset',
    refresh: 'Refresh', loading: 'Loading…', none: 'none', yes: 'yes', no: 'no',
    unreachable: 'Server unreachable.',
    bot: 'Bot', whatsapp: 'WhatsApp', storage: 'Storage (Google Sheet)', pending_writes: 'Pending writes',
    last_saved: 'Last saved', started: 'Started', memory: 'Memory', catalog: 'Catalog', calendar: 'Calendar',
    model: 'AI model', openai_key: 'OpenAI key', knowledge: 'Knowledge base', owner_number: 'Owner number',
    paused_chats: 'Paused chats', products: 'products', never: 'never',
    ready: 'ready', starting: 'starting…', connected: 'connected', set: 'set', missing: 'missing',
    not_wired: 'not wired yet', not_configured: 'not set up yet', error: 'error',
    g_bot: 'Bot behaviour', g_contacts: 'Contacts', g_business: 'Business', g_shop: 'Shop',
    g_calendar: 'Calendar', g_studio: 'Studio', g_dashboard: 'Dashboard',
    src_env: 'from .env', src_dashboard: 'changed here', src_default: 'default',
    settings_intro: 'Only what is actually changed day to day. Changes apply immediately, with no redeploy. Everything technical - rules, addresses, calendar, keys - is set in Render.',
    qr_title: 'Connect WhatsApp', qr_scan: 'Scan the QR code with WhatsApp: Settings → Linked devices → Link a device.',
    qr_wait: 'Waiting for a QR code…', qr_connected: 'Connected. No QR code needed.',
    wa_blocked: 'Blocked', qr_blocked: 'WhatsApp rejected several connection attempts in a row. Automatic retries were stopped so the number doesn\'t get flagged further. Wait a few hours, then click "Connect" below.',
    connect: 'Connect', relink: 'Re-link (new QR)', relink_confirm: 'Really log out? A new QR scan will be needed.',
    no_bookings: 'No booking requests yet.',
    b_id: 'No.', b_status: 'Status', b_customer: 'Customer', b_product: 'Set', b_pickup: 'Pickup', b_return: 'Return', b_created: 'Created',
    b_today: 'Today', b_tomorrow: 'Tomorrow', b_past: 'Past',
    cal_hint: 'Share the calendar with:', copy: 'Copy', copied: 'Copied ✓',
    g_calendar_access: 'Calendar access',
    alerts_where_title: 'Where alerts go',
    alerts_where_to: 'Sent to',
    alerts_where_help: 'That is the phone this number is connected on. There is nothing to fill in: whoever scans the QR code gets the alerts. They arrive in that phone\'s own WhatsApp chat ("Message yourself").',
    alerts_where_offline: 'This number is not connected, so no alerts are going out right now. Connect it on the Numbers page.',
    cal_not_ready: 'Calendar access is not set up yet (GOOGLE_SERVICE_ACCOUNT_JSON_B64 is missing in Render). Ask the developer.',
    cal_steps: '1) Create a new Google Calendar (calendar.google.com). 2) Settings and sharing → Share with specific people → paste this address → choose "Make changes to events" → Send. 3) Further down under "Integrate calendar", copy the Calendar ID and pass it on - it is entered in Render (GOOGLE_CALENDAR_ID for PartyDekoMiet, STUDIO_CALENDAR_ID for the Studio).',
    nav_chats: 'Chats', tab_qr: 'QR code', tab_pair: 'With number',
    pair_title: 'Connect with a phone number',
    pair_hint: 'Enter the bot phone\u2019s number (international, no +). Then on the phone: WhatsApp → Settings → Linked devices → Link a device → "Link with phone number instead".',
    pair_btn: 'Request code', pair_wait: 'Requesting the code…',
    pair_enter: 'Enter this code on the phone:', pair_cancel: 'Cancel',
    chat_none: 'No chats yet.', chat_pick: 'Pick a chat on the left.',
    chat_send: 'Send', chat_ph: 'Write a message…',
    chat_paused: 'Bot paused', chat_back: 'Back',
    chat_sent_note: 'Writing here pauses the bot in this chat.',
    resume_bot: 'Re-activate the bot',
    nav_test: 'Test', test_intro: 'Chat with the real bot, without WhatsApp. Customers never see this.',
    test_try: 'Try quickly:', test_who: 'Test customer', test_sub: 'testing only, not a real chat',
    test_reset: 'Restart', test_tools: 'Tools used',
    test_blocked: 'reply blocked by the rules', test_handoff: 'handed to a human',
    test_other: 'other business - handed over',
    hero_on: 'Bot is active', hero_off: 'Bot is switched off',
    hero_on_sub: 'Customers get answers automatically.',
    hero_off_sub: 'Messages are read but not answered.',
    hero_nowa: 'WhatsApp not connected',
    hero_nowa_sub: 'Link the phone first, then the bot can answer.',
    hero_boot: 'Starting…', hero_boot_sub: 'One moment, the bot is coming up.',
    q_test: 'Test the bot', q_chats: 'Read chats', q_book: 'Bookings', q_appt: 'Appointments', q_set: 'Settings',
    link_wa: 'Link now', problems: 'To do', all_good: 'Everything is set up.',
    fix_sheet: 'Connect the Google Sheet (SHEET_SECRET)',
    fix_key: 'Add the OpenAI key',
    fix_cal: 'Set up the calendar',
    fix_owner: 'Add the owner number',
    fix_wa: 'Link the WhatsApp phone',
    fix_ai: 'OpenAI key is being rejected – set a new key in Render',
    ai_ok: 'answering', ai_bad: 'failing',
    b_action: 'Change status', b_confirm: 'Confirm', b_cancel: 'Cancel', b_pending: 'Back to pending',
    b_confirm_q: 'Payment received? The booking will be set to CONFIRMED.',
    b_cancel_q: 'Cancel this booking? The calendar entry is deleted and the days become free again.',
    b_clear: 'Delete cancelled ({n})',
    b_clear_q: 'Permanently delete {n} cancelled entries? Open and confirmed appointments are untouched.',
    b_cal_warn: 'Booking changed, but the calendar could not be updated:',
    last_skip: 'Last message not answered',
    sk_paused: 'chat paused', sk_bot_off: 'bot switched off',
    sk_rate_limit: 'hourly limit', sk_no_agent: 'no OpenAI key',
    b_intro: 'New requests stay open until the payment arrives in the shop. Then tap "Confirm".',
    b_f_open: 'Open', b_f_conf: 'Confirmed', b_f_canc: 'Cancelled', b_f_all: 'All',
    b_s_pending: 'Open', b_s_confirmed: 'Confirmed', b_s_cancelled: 'Cancelled',
    b_open_chat: 'open chat',
    s_adv: 'Advanced', s_unsaved: 'Unsaved changes',

    biz_party: 'PartyDeko', biz_studio: 'Studio',
    lb_ok: 'OK', lb_yes: 'Yes, continue', lb_cancel: 'Cancel',
    setup: 'Setup', setup_done_title: 'Setup complete', su_optional: '(optional)',
    su_location: 'Add a location',
    su_service: 'Add services with duration and price',
    su_details: 'Say what each service includes',
    su_pro: 'Add professionals',
    su_photo: 'Upload photos',
    su_hours: 'Connect the calendar',
    su_alert: 'Set a number for alerts',
    su_wa: 'Link the WhatsApp number',
    su_faq: 'Answer common questions',
    nav_faq: 'Questions & answers',
    empty_add: 'Add one now',
    no_locations_yet: 'No location added yet.',
    no_services_yet: 'No service added yet.',
    pick_none: 'None yet',
    add_first: 'Add one first',
    chat_search: 'Search', chat_no_match: 'Nothing found.',
    chat_f_all: 'All', chat_f_waiting: 'Waiting', chat_f_paused: 'Paused',
    chat_f_empty: 'Nothing here right now.', chat_msgs: 'messages',
    chat_delete: 'Delete history',
    chat_delete_q: 'Delete the stored history with {who}? This only affects this dashboard - the conversation stays on WhatsApp.',
    l_no_address: 'Address missing',
    s_missing: 'Still missing:',
    s_m_price: 'Price', s_m_duration: 'Duration', s_m_notes: 'Description', s_m_photo: 'Picture',
    s_photo_help: 'A picture of this service - the room, the table, an example. The bot sends it along when somebody asks about this service. Not a photo of a person: that belongs on her own profile.',
    p_no_location: 'No location', p_no_photo: 'No photo',
    p_gallery_help: 'Several pictures are possible. The first one is the main picture - that is the one the assistant sends when it sends one.',
    photo_main: 'Main picture', photo_make_main: 'Make main',
    photo_delete_q: 'Remove this picture? The file stays in your Google Drive.',
    l_photo_help: 'A picture of the entrance, so customers find the door.',
    her_number: 'This number is hers',
    s_notes_help: 'What this service includes. This is exactly what the bot tells a customer who asks for details - leave it empty and it will say it does not know.',
    f_intro: 'Your own questions and answers. The bot uses them word for word - it does not rewrite them.',
    no_faq: 'No questions added yet.',
    f_question: "Customer's question", f_answer_de: 'Answer (German)', f_answer_en: 'Answer (English)',
    f_q_help: 'How a customer would ask it. E.g. "Do you have parking?"',
    f_a_help: 'One language is enough - the other will use the same answer.',
    nav_appointments: 'Appointments', nav_professionals: 'Professionals', nav_services: 'Services', nav_locations: 'Locations',
    add: 'Add', edit: 'Edit', delete: 'Delete', delete_confirm: 'Really delete this?',
    active: 'Active', inactive: 'Inactive', name: 'Name', photo: 'Photo', upload_photo: 'Upload photo',
    p_age: 'Age', p_languages: 'Languages (comma-separated)', p_lang_short: 'Languages', p_hours: 'Working hours', p_location: 'Location', p_address: 'Address',
    p_whatsapp: 'WhatsApp number', p_no_number: 'none',
    p_whatsapp_help: 'Her own number. She then gets every request for her and can reply Y to confirm or N to decline. Empty = she gets nothing.',
    p_location_help: 'Just type it. A new location is created, a known one is reused.',
    p_location_ph: 'e.g. Studio Zurich',
    p_none_lang: 'none', p_none_hours: 'not entered yet',
    p_intro: 'Who takes appointments: name, languages, photo, working hours and the location she works at. Each person can have her own WhatsApp number (see "Numbers").',
    no_professionals: 'No professionals yet.',
    s_name: 'Service', s_for: 'For', s_for_all: 'Every professional', s_duration: 'Duration (min)', s_price: 'Price (CHF)', s_notes: 'Notes',
    s_intro: 'What is offered, how long it takes and what it costs. The bot may name only these services and only these prices. "Every professional" = all of them offer it; one person selected = only she does.',
    s_g_all: 'Every professional', s_g_own: 'Only this person',
    no_services: 'No services yet.',
    l_name: 'Location', l_address: 'Address',
    l_intro: 'The addresses that are worked from. Each professional is assigned to one, and that is the address the bot gives the customer.',
    no_locations: 'No locations yet.',
    appt_intro: 'New requests stay open until the team confirms them.',
    a_professional: 'Professional', a_service: 'Service', a_date: 'Date', a_time: 'Time',
    no_appointments: 'No appointment requests yet.',
    save_err: 'Could not save',
  },

  /**
   * Brazilian Portuguese.
   *
   * The owner asked for it because he does not read German well, and a manual
   * in his language explaining screens he cannot read would have been half a
   * job. The WhatsApp wording follows the Brazilian app - "Aparelhos
   * conectados", "Mensagem para voce mesmo" - because that is what he will
   * actually see on his phone while following an instruction.
   *
   * This is the dashboard only. The bot already answers customers in whatever
   * language they write in, and nothing on that side is touched.
   */
  pt: {
    nav_status: 'Status', nav_settings: 'Configurações', nav_whatsapp: 'WhatsApp', nav_bookings: 'Reservas',
    nav_calendar: 'Agenda',
    roster_title: 'Quem está em atendimento', roster_busy: 'Ocupada', roster_free: 'Livre',
    roster_since: 'desde', roster_set_busy: 'Marcar como ocupada', roster_set_free: 'Marcar como livre',
    roster_no_number: 'sem número próprio',
    cal_title: 'Agenda', cal_block: 'Bloquear horário', cal_free: 'Nada neste dia.',
    cal_allday: 'Dia inteiro', cal_date: 'Data', cal_whole_day: 'Dia inteiro',
    cal_whole_day_help: 'Bloquear o dia inteiro', cal_from_to: 'Das – às',
    cal_note: 'Observação', cal_note_ph: 'ex.: férias, particular, fechado',
    cal_unblock_confirm: 'Remover este bloqueio?',
    cal_src_here: 'Os agendamentos ficam aqui no painel – o Google Agenda não é necessário.',
    cal_src_google: 'Os agendamentos ficam no seu Google Agenda.',
    cal_use_local: 'Passar para a agenda do painel',
    cal_use_local_confirm: 'Manter os próximos agendamentos no painel em vez do Google Agenda? Os registros já existentes no Google permanecem onde estão.',
    cal_use_local_done: 'Pronto – a agenda agora funciona aqui no painel.',
    cal_intro: 'Todos os agendamentos e todos os horários bloqueados. O que está aqui é o que o bot enxerga – ele nunca oferece um horário já ocupado.',
    st_pending: 'Em aberto', st_confirmed: 'Confirmado',
    nav_more: 'Mais',
    nav_numbers: 'Números',
    biz_pick: 'Escolher o número',
    n_intro: 'Cada profissional pode ter o seu próprio número de WhatsApp. Os clientes escrevem direto para ela, e ela vê apenas as suas conversas e os seus agendamentos.',
    n_name: 'Nome deste número',
    n_name_help: 'É assim que o aparelho aparece no celular dela em "Aparelhos conectados". O primeiro nome costuma ser o melhor.',
    n_for: 'Pertence a',
    n_for_none: 'Ainda não atribuído a ninguém',
    n_for_help: 'Neste número o bot fala somente sobre ela, além dos serviços que todas oferecem.',
    n_alerts_here: 'Os avisos vão para o celular em que este número está conectado.',
    n_alerts_offline: 'Os avisos vão para o celular em que este número está conectado – assim que ele estiver conectado.',
    n_left: '{used} de {max} números em uso. Restam {left}.',
    n_full: 'Os {max} números estão todos em uso. Remova um para adicionar outro.',
    n_connect: 'Conectar',
    n_open: 'Abrir o código QR',
    n_connected: 'Conectado',
    n_offline: 'Não conectado',
    n_builtin: 'Fixo no sistema',
    n_none: 'Ainda não há um número separado para nenhuma profissional.',
    n_delete_confirm: 'Remover este número? Ele será desconectado e o acesso apagado. As conversas são mantidas.',
    tech_details: 'Dados técnicos',
    logout: 'Sair', save: 'Salvar', saving: 'Salvando…', saved: 'Salvo', reset: 'Desfazer',
    refresh: 'Atualizar', loading: 'Carregando…', none: 'nenhum', yes: 'sim', no: 'não',
    unreachable: 'Servidor fora de alcance.',
    bot: 'Bot', whatsapp: 'WhatsApp', storage: 'Armazenamento (Google Sheet)', pending_writes: 'Gravações pendentes',
    last_saved: 'Salvo pela última vez', started: 'Iniciado', memory: 'Memória', catalog: 'Catálogo', calendar: 'Agenda',
    model: 'Modelo de IA', openai_key: 'Chave da OpenAI', knowledge: 'Base de conhecimento', owner_number: 'Número do responsável',
    paused_chats: 'Conversas pausadas', products: 'produtos', never: 'nunca',
    ready: 'pronto', starting: 'iniciando…', connected: 'conectado', set: 'definido', missing: 'faltando',
    not_wired: 'ainda não ligado', not_configured: 'ainda não configurado', error: 'erro',
    g_bot: 'Comportamento do bot', g_contacts: 'Contatos', g_business: 'Empresa', g_shop: 'Loja',
    g_calendar: 'Agenda', g_studio: 'Studio', g_dashboard: 'Painel',
    src_env: 'do .env', src_dashboard: 'alterado aqui', src_default: 'padrão',
    settings_intro: 'Apenas o que realmente muda no dia a dia. As alterações valem imediatamente, sem nova publicação. Tudo o que é técnico – regras, endereços, agenda, chaves – fica no Render.',
    qr_title: 'Conectar o WhatsApp', qr_scan: 'Leia o código QR com o WhatsApp: Configurações → Aparelhos conectados → Conectar um aparelho.',
    qr_wait: 'Aguardando um código QR…', qr_connected: 'Conectado. Nenhum código QR é necessário.',
    wa_blocked: 'Bloqueado', qr_blocked: 'O WhatsApp recusou várias tentativas de conexão seguidas. As tentativas automáticas foram interrompidas para o número não ser penalizado ainda mais. Espere algumas horas e clique em "Conectar" abaixo.',
    connect: 'Conectar', relink: 'Reconectar (novo QR)', relink_confirm: 'Deseja mesmo desconectar? Será preciso ler um novo código QR.',
    no_bookings: 'Ainda não há pedidos de reserva.',
    b_id: 'Nº', b_status: 'Status', b_customer: 'Cliente', b_product: 'Conjunto', b_pickup: 'Retirada', b_return: 'Devolução', b_created: 'Criado em',
    b_today: 'Hoje', b_tomorrow: 'Amanhã', b_past: 'Passado',
    cal_hint: 'Compartilhe a agenda com:', copy: 'Copiar', copied: 'Copiado ✓',
    g_calendar_access: 'Acesso à agenda',
    alerts_where_title: 'Para onde vão os avisos',
    alerts_where_to: 'Enviados para',
    alerts_where_help: 'É o celular em que este número está conectado. Não há nada a preencher: quem lê o código QR recebe os avisos. Eles chegam na conversa do próprio celular ("Mensagem para você mesmo").',
    alerts_where_offline: 'Este número não está conectado, então nenhum aviso está saindo no momento. Conecte-o na página Números.',
    cal_not_ready: 'O acesso à agenda ainda não foi configurado (falta GOOGLE_SERVICE_ACCOUNT_JSON_B64 no Render). Fale com o desenvolvedor.',
    cal_steps: '1) Crie uma nova agenda no Google (calendar.google.com). 2) Configurações e compartilhamento → Compartilhar com pessoas específicas → cole este endereço → escolha "Fazer alterações nos eventos" → Enviar. 3) Mais abaixo, em "Integrar agenda", copie o ID da agenda e repasse – ele é inserido no Render (GOOGLE_CALENDAR_ID para a PartyDekoMiet, STUDIO_CALENDAR_ID para o Studio).',
    nav_chats: 'Conversas', tab_qr: 'Código QR', tab_pair: 'Com número',
    pair_title: 'Conectar com um número de telefone',
    pair_hint: 'Digite o número do celular do bot (formato internacional, sem +). Depois, no celular: WhatsApp → Configurações → Aparelhos conectados → Conectar um aparelho → "Conectar com número de telefone".',
    pair_btn: 'Pedir código', pair_wait: 'Solicitando o código…',
    pair_enter: 'Digite este código no celular:', pair_cancel: 'Cancelar',
    chat_none: 'Ainda não há conversas.', chat_pick: 'Escolha uma conversa à esquerda.',
    chat_send: 'Enviar', chat_ph: 'Escreva uma mensagem…',
    chat_paused: 'Bot pausado', chat_back: 'Voltar',
    chat_sent_note: 'Escrever aqui pausa o bot nesta conversa.',
    resume_bot: 'Reativar o bot',
    nav_test: 'Teste', test_intro: 'Converse com o bot de verdade, sem o WhatsApp. Os clientes nunca veem isto.',
    test_try: 'Experimente:', test_who: 'Cliente de teste', test_sub: 'apenas teste, não é uma conversa real',
    test_reset: 'Recomeçar', test_tools: 'Ferramentas usadas',
    test_blocked: 'resposta bloqueada pelas regras', test_handoff: 'passado para uma pessoa',
    test_other: 'outra empresa – repassado',
    hero_on: 'O bot está ativo', hero_off: 'O bot está desligado',
    hero_on_sub: 'Os clientes recebem respostas automaticamente.',
    hero_off_sub: 'As mensagens são lidas, mas não respondidas.',
    hero_nowa: 'WhatsApp não conectado',
    hero_nowa_sub: 'Conecte primeiro o celular, aí o bot pode responder.',
    hero_boot: 'Iniciando…', hero_boot_sub: 'Um momento, o bot está subindo.',
    q_test: 'Testar o bot', q_chats: 'Ler conversas', q_book: 'Reservas', q_appt: 'Agendamentos', q_set: 'Configurações',
    link_wa: 'Conectar agora', problems: 'A fazer', all_good: 'Está tudo configurado.',
    fix_sheet: 'Conectar a planilha do Google (SHEET_SECRET)',
    fix_key: 'Adicionar a chave da OpenAI',
    fix_cal: 'Configurar a agenda',
    fix_owner: 'Adicionar o número do responsável',
    fix_wa: 'Conectar o celular do WhatsApp',
    fix_ai: 'A chave da OpenAI está sendo recusada – defina uma nova no Render',
    ai_ok: 'respondendo', ai_bad: 'falhando',
    b_action: 'Mudar status', b_confirm: 'Confirmar', b_cancel: 'Cancelar', b_pending: 'Voltar para em aberto',
    b_confirm_q: 'Pagamento recebido? A reserva passará para CONFIRMADA.',
    b_cancel_q: 'Cancelar esta reserva? O registro na agenda é apagado e os dias ficam livres de novo.',
    b_clear: 'Apagar canceladas ({n})',
    b_clear_q: 'Apagar definitivamente {n} registros cancelados? Os agendamentos em aberto e confirmados não são tocados.',
    b_cal_warn: 'A reserva foi alterada, mas a agenda não pôde ser atualizada:',
    last_skip: 'Última mensagem não respondida',
    sk_paused: 'conversa pausada', sk_bot_off: 'bot desligado',
    sk_rate_limit: 'limite por hora', sk_no_agent: 'sem chave da OpenAI',
    b_intro: 'Os novos pedidos ficam em aberto até o pagamento chegar na loja. Depois toque em "Confirmar".',
    b_f_open: 'Em aberto', b_f_conf: 'Confirmadas', b_f_canc: 'Canceladas', b_f_all: 'Todas',
    b_s_pending: 'Em aberto', b_s_confirmed: 'Confirmada', b_s_cancelled: 'Cancelada',
    b_open_chat: 'abrir conversa',
    s_adv: 'Avançado', s_unsaved: 'Alterações não salvas',

    biz_party: 'PartyDeko', biz_studio: 'Studio',
    lb_ok: 'OK', lb_yes: 'Sim, continuar', lb_cancel: 'Cancelar',
    setup: 'Configuração inicial', setup_done_title: 'Configuração concluída', su_optional: '(opcional)',
    su_location: 'Adicionar um endereço',
    su_service: 'Adicionar serviços com duração e preço',
    su_details: 'Descrever o que cada serviço inclui',
    su_pro: 'Adicionar as profissionais',
    su_photo: 'Enviar fotos',
    su_hours: 'Conectar a agenda',
    su_alert: 'Definir um número para os avisos',
    su_wa: 'Conectar o número de WhatsApp',
    su_faq: 'Responder às perguntas frequentes',
    nav_faq: 'Perguntas e respostas',
    empty_add: 'Adicionar agora',
    no_locations_yet: 'Nenhum local adicionado ainda.',
    no_services_yet: 'Nenhum serviço adicionado ainda.',
    pick_none: 'Nenhum ainda',
    add_first: 'Adicione um primeiro',
    chat_search: 'Buscar', chat_no_match: 'Nada encontrado.',
    chat_f_all: 'Todas', chat_f_waiting: 'Aguardando', chat_f_paused: 'Pausadas',
    chat_f_empty: 'Nada aqui no momento.', chat_msgs: 'mensagens',
    chat_delete: 'Apagar histórico',
    chat_delete_q: 'Apagar o histórico guardado de {who}? Isso afeta apenas este painel – a conversa continua no WhatsApp.',
    l_no_address: 'Endereço faltando',
    s_missing: 'Ainda falta:',
    s_m_price: 'Preço', s_m_duration: 'Duração', s_m_notes: 'Descrição', s_m_photo: 'Imagem',
    s_photo_help: 'Uma imagem deste serviço – a sala, a maca, um exemplo. O bot a envia junto quando alguém pergunta sobre este serviço. Não é foto de pessoa: essa vai no perfil dela.',
    p_no_location: 'Sem local', p_no_photo: 'Sem foto',
    p_gallery_help: 'É possível ter várias fotos. A primeira é a principal - é essa que o assistente envia quando envia uma.',
    photo_main: 'Foto principal', photo_make_main: 'Tornar principal',
    photo_delete_q: 'Remover esta foto? O arquivo continua no seu Google Drive.',
    l_photo_help: 'Uma foto da entrada, para o cliente achar a porta.',
    her_number: 'Este número é dela',
    s_notes_help: 'O que este serviço inclui. É exatamente isto que o bot diz a um cliente que pede detalhes – se ficar vazio, ele dirá que não sabe.',
    f_intro: 'Suas próprias perguntas e respostas. O bot as usa palavra por palavra – ele não as reescreve.',
    no_faq: 'Nenhuma pergunta adicionada ainda.',
    f_question: 'Pergunta do cliente', f_answer_de: 'Resposta (alemão)', f_answer_en: 'Resposta (inglês)',
    f_q_help: 'Como um cliente perguntaria. Ex.: "Vocês têm estacionamento?"',
    f_a_help: 'Um idioma já basta – o outro usará a mesma resposta.',
    nav_appointments: 'Agendamentos', nav_professionals: 'Profissionais', nav_services: 'Serviços', nav_locations: 'Locais',
    add: 'Adicionar', edit: 'Editar', delete: 'Apagar', delete_confirm: 'Apagar mesmo?',
    active: 'Ativo', inactive: 'Inativo', name: 'Nome', photo: 'Foto', upload_photo: 'Enviar foto',
    p_age: 'Idade', p_languages: 'Idiomas (separados por vírgula)', p_lang_short: 'Idiomas', p_hours: 'Horário de trabalho', p_location: 'Local', p_address: 'Endereço',
    p_whatsapp: 'Número de WhatsApp', p_no_number: 'nenhum',
    p_whatsapp_help: 'O número dela. Assim ela recebe cada pedido que for para ela e pode responder J para confirmar ou N para recusar. Vazio = ela não recebe nada.',
    p_location_help: 'Basta digitar. Um endereço novo é criado, um já conhecido é reaproveitado.',
    p_location_ph: 'ex.: Studio Zurique',
    p_none_lang: 'nenhum', p_none_hours: 'ainda não informado',
    p_intro: 'Quem atende: nome, idiomas, foto, horário de trabalho e o endereço onde trabalha. Cada pessoa pode ter o seu próprio número de WhatsApp (veja "Números").',
    no_professionals: 'Nenhuma profissional ainda.',
    s_name: 'Serviço', s_for: 'Para', s_for_all: 'Todas as profissionais', s_duration: 'Duração (min)', s_price: 'Preço (CHF)', s_notes: 'Observações',
    s_intro: 'O que é oferecido, quanto tempo leva e quanto custa. O bot só pode citar estes serviços e só estes preços. "Todas as profissionais" = todas oferecem; uma pessoa selecionada = apenas ela.',
    s_g_all: 'Todas as profissionais', s_g_own: 'Apenas esta pessoa',
    no_services: 'Nenhum serviço ainda.',
    l_name: 'Local', l_address: 'Endereço',
    l_intro: 'Os locais onde se trabalha. Cada profissional é vinculada a um, e é o endereço desse local que o bot informa ao cliente.',
    no_locations: 'Nenhum local ainda.',
    appt_intro: 'Os novos pedidos ficam em aberto até a equipe confirmá-los.',
    a_professional: 'Profissional', a_service: 'Serviço', a_date: 'Data', a_time: 'Horário',
    no_appointments: 'Ainda não há pedidos de agendamento.',
    save_err: 'Não foi possível salvar',
  },
};

let LANG = localStorage.getItem('dashLang') || 'de';

/**
 * One dashboard, two businesses. The selected one is a per-browser choice
 * (like the language), never sent anywhere until a page's own script reads
 * it - this file only needs to carry it through every API call and draw the
 * switch, so every page's logic stays oblivious to the other business.
 */
let BIZ = localStorage.getItem('dashBiz') || 'party';
function setBiz(biz) {
  if (biz === BIZ) return;
  BIZ = biz;
  localStorage.setItem('dashBiz', biz);
  location.reload();
}

/**
 * The numbers this dashboard can switch between.
 *
 * Two buttons worked while there were two. There are six now - PartyDekoMiet,
 * the Studio, and one per professional - so it is a picker, and the list comes
 * from the server. It is cached in this browser so the picker draws instantly
 * on load instead of flashing empty, then refreshed in the background.
 */
const BUILT_IN_LINES = [{ id: 'party', name: 'PartyDekoMiet' }, { id: 'studio', name: 'Studio' }];
let LINES = BUILT_IN_LINES;
try {
  const cached = JSON.parse(localStorage.getItem('dashLines') || 'null');
  if (Array.isArray(cached) && cached.length) LINES = cached;
} catch { /* a cleared or corrupt cache just means the built-in two */ }

function lineName(id) {
  return LINES.find((l) => l.id === id)?.name || BUILT_IN_LINES.find((l) => l.id === id)?.name || 'PartyDekoMiet';
}

function bizOptions() {
  return LINES.map((l) =>
    `<option value="${escapeHtml(l.id)}" ${l.id === BIZ ? 'selected' : ''}>${escapeHtml(l.name)}</option>`).join('');
}

async function refreshLines() {
  try {
    const res = await fetch('/api/lines');
    if (!res.ok) return; // an older deploy without this endpoint keeps the two built-ins
    const data = await res.json();
    if (!Array.isArray(data.lines)) return;
    const next = data.lines.filter((l) => l.builtIn || l.active).map((l) => ({ id: l.id, name: l.name }));
    if (!next.length) return;
    if (JSON.stringify(next) === JSON.stringify(LINES)) return;
    LINES = next;
    localStorage.setItem('dashLines', JSON.stringify(next));
    // A number that was deleted or switched off while this tab was open would
    // otherwise keep sending ?biz= for something that no longer answers.
    if (!LINES.some((l) => l.id === BIZ)) { setBiz('party'); return; }
    for (const sel of document.querySelectorAll('.bizpick')) sel.innerHTML = bizOptions();
    for (const el of document.querySelectorAll('.brandname')) el.textContent = brandName();
  } catch { /* offline: the cached list is still correct enough to navigate */ }
}

/**
 * Saves the chosen language on the server too, so the dashboard opens in the
 * same language on the phone and on the laptop, and so the setting shown under
 * Settings matches what the switch did.
 */
async function persistLang(lang) {
  try {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dashboardLanguage: lang }),
    });
  } catch {
    /* the local choice already applies; a failed save is not worth an alert */
  }
}
const t = (k) => (T[LANG] && T[LANG][k]) || T.de[k] || k;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pill = (text, kind) => `<span class="pill ${kind}">${esc(text)}</span>`;
/** A picked file as base64, which is how pictures travel to the server here. */
async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
/** The dashboard languages, in the order the switch shows them. */
const LANGS = [['de', 'DE'], ['en', 'EN'], ['pt', 'PT']];
const LOCALES = { de: 'de-CH', en: 'en-GB', pt: 'pt-BR' };

/** The date locale for the chosen language. Every page uses this one. */
const locale = () => LOCALES[LANG] || LOCALES.de;

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(locale()) : t('never'));

function setLang(lang) {
  LANG = lang;
  localStorage.setItem('dashLang', lang);
  persistLang(lang).finally(() => location.reload());
}

/**
 * Renders the shell: a sidebar on desktop, a bottom tab bar on phones.
 * The page's own markup goes inside <div id="content">.
 */
/**
 * Line icons, drawn inline.
 *
 * These were emoji. Emoji are the one thing on a screen that renders
 * differently on every phone and makes a paid tool look like a weekend
 * project, so they are gone. Stroke icons inherit `currentColor`, which means
 * the active-tab and hover colours below need no icon-specific rules.
 */
const ICON_PATHS = {
  status: '<path d="M3.2 12h3.6l2.4-5.8 4 11.6 2.4-5.8h4.2"/>',
  chats: '<path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 19.5l1.4-4.4A7.5 7.5 0 1 1 20 11.5Z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/>',
  link: '<path d="M10 13.8a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10.2a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1-1"/>',
  person: '<circle cx="12" cy="8.2" r="3.6"/><path d="M5.5 20c.7-3.4 3.3-5.3 6.5-5.3s5.8 1.9 6.5 5.3"/>',
  list: '<path d="M9 7h11M9 12h11M9 17h11M4.6 7h.01M4.6 12h.01M4.6 17h.01"/>',
  pin: '<path d="M12 21s6.2-5.3 6.2-10A6.2 6.2 0 0 0 5.8 11c0 4.7 6.2 10 6.2 10Z"/><circle cx="12" cy="10.6" r="2.3"/>',
  help: '<circle cx="12" cy="12" r="8.4"/><path d="M9.7 9.4a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1.1 1-1.1 1.8M12 16.8h.01"/>',
  settings: '<path d="M4 7.5h8.2M18.2 7.5H20M4 16.5h2.2M12.2 16.5H20"/><circle cx="15.2" cy="7.5" r="2.4"/><circle cx="9.2" cy="16.5" r="2.4"/>',
  more: '<circle cx="5.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18.5" cy="12" r="1.4"/>',
  play: '<path d="M8.4 5.6 18 12l-9.6 6.4V5.6Z"/>',
};

/** @param {string} name a key of ICON_PATHS */
function icon(name) {
  const d = ICON_PATHS[name] || ICON_PATHS.status;
  return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
}

/** The nav, in the order it reads best in the sidebar. */
const NAV_LINKS = {
  party: [
    ['/', 'nav_status', 'status'],
    ['/chats', 'nav_chats', 'chats'],
    ['/bookings', 'nav_bookings', 'calendar'],
    ['/calendar', 'nav_calendar', 'calendar'],
    ['/whatsapp', 'nav_whatsapp', 'link'],
    ['/faq', 'nav_faq', 'help'],
    ['/settings', 'nav_settings', 'settings'],
  ],
  studio: [
    ['/', 'nav_status', 'status'],
    ['/chats', 'nav_chats', 'chats'],
    ['/bookings', 'nav_appointments', 'calendar'],
    ['/calendar', 'nav_calendar', 'calendar'],
    ['/professionals', 'nav_professionals', 'person'],
    ['/services', 'nav_services', 'list'],
    // No WhatsApp entry and no Locations entry on the Studio's menu.
    // The Studio has several numbers, so linking one belongs on Nummern, where
    // you pick which number you are linking; a single WhatsApp page could only
    // ever mean the main one, which is what confused people. Locations are now
    // typed straight into the professional's own form - they exist only to
    // answer "where do I come to", so a page of their own was a trip away from
    // the only form that uses them.
    ['/numbers', 'nav_numbers', 'person'],
    ['/faq', 'nav_faq', 'help'],
    ['/settings', 'nav_settings', 'settings'],
  ],
  // A professional's own number: everything about her, in one place, so
  // nobody has to switch back to the Studio to answer a question about her.
  // Her status with her details, her chats, her appointments, her calendar,
  // and what she can be booked for - her own services plus the ones the whole
  // studio offers. The team list and the locations stay on the Studio's side,
  // because they are the studio's and are edited once.
  pro: [
    ['/', 'nav_status', 'status'],
    ['/chats', 'nav_chats', 'chats'],
    ['/bookings', 'nav_appointments', 'calendar'],
    ['/calendar', 'nav_calendar', 'calendar'],
    ['/services', 'nav_services', 'list'],
    ['/whatsapp', 'nav_whatsapp', 'link'],
    ['/settings', 'nav_settings', 'settings'],
  ],
};

/**
 * The four tabs a phone shows, plus "More" for the rest.
 *
 * Deliberately not "the first four of the list above": the sidebar reads in a
 * logical order, a phone bar has to carry the four pages that get opened every
 * day. The Studio used to squeeze all nine into one phone-width bar, which is
 * a row of 10px labels - the client's complaint was that he could not tell
 * what to tap.
 */
const PHONE_TABS = {
  party: ['/', '/chats', '/bookings', '/settings'],
  studio: ['/', '/chats', '/bookings', '/services'],
  // Same four as the Studio. Connecting the number is a one-off job, not a
  // daily page, so WhatsApp moves behind "More" where the rest of the setup is.
  pro: ['/', '/chats', '/bookings', '/services'],
};

/** The selected number's own name. Every place the brand is shown reads this. */
function brandName() {
  return lineName(BIZ);
}

function renderNav(active) {
  // Anything that is not one of the two built-ins is a professional's number.
  const links = NAV_LINKS[BIZ] || NAV_LINKS.pro;
  // Each page ships a static <title> with the party name in it. The browser tab
  // is the one label that is visible on every page and in every bookmark, so it
  // has to follow the switch like the sidebar does.
  const pageKey = links.find(([h]) => h === active)?.[1] || 'nav_status';
  document.title = `${t(pageKey)} – ${brandName()}`;
  // Built from the list rather than written out, so a fourth language is one
  // entry here and a block in T, not a hunt through the markup.
  const langBtns = `<span class="langswitch">
      ${LANGS.map(([code, label]) =>
        `<button class="${LANG === code ? 'on' : ''}" onclick="setLang('${code}')">${label}</button>`).join('')}
    </span>`;
  const bizBtns = `<label class="bizswitch">
      <span class="sr">${t('biz_pick')}</span>
      <select class="bizpick" onchange="setBiz(this.value)">${bizOptions()}</select>
    </label>`;

  const item = ([href, key, ic]) =>
    `<a href="${href}" class="${href === active ? 'on' : ''}">${icon(ic)}<span>${t(key)}</span></a>`;

  const side = document.createElement('aside');
  side.className = 'side';
  side.innerHTML = `
    <div class="brand"><span class="brandname">${escapeHtml(brandName())}</span><small>WhatsApp Assistant</small></div>
    ${bizBtns}
    <nav>${links.map(item).join('')}</nav>
    <div class="grow"></div>
    <div class="foot">
      ${langBtns}
      <form method="post" action="/logout" style="margin:0">
        <button class="link" type="submit">${t('logout')}</button>
      </form>
    </div>`;

  const shell = document.querySelector('.shell');
  shell.insertBefore(side, shell.firstChild);

  // ── Phone: four tabs plus "More" ────────────────────────────────────────
  // Its own element rather than the sidebar restyled, because the two carry
  // different items now: the sidebar lists everything, the bar lists the four
  // daily pages.
  const tabHrefs = PHONE_TABS[BIZ] || PHONE_TABS.pro;
  const tabs = tabHrefs.map((h) => links.find(([href]) => href === h)).filter(Boolean);
  const rest = links.filter(([href]) => !tabHrefs.includes(href));
  // An open page that lives behind "More" still has to look selected.
  const moreOn = rest.some(([href]) => href === active) ? 'on' : '';

  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  bar.innerHTML = `${tabs.map(item).join('')}
    <button class="${moreOn}" id="morebtn" aria-expanded="false">${icon('more')}<span>${t('nav_more')}</span></button>`;
  document.body.appendChild(bar);

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `<div class="sheet-card">
      <nav>${rest.map(item).join('')}</nav>
      <div class="sheet-foot">
        ${langBtns}
        <form method="post" action="/logout" style="margin:0">
          <button class="link" type="submit">${t('logout')}</button>
        </form>
      </div>
    </div>`;
  document.body.appendChild(sheet);

  const closeSheet = () => {
    sheet.classList.remove('on');
    document.getElementById('morebtn').setAttribute('aria-expanded', 'false');
  };
  document.getElementById('morebtn').onclick = () => {
    const open = !sheet.classList.contains('on');
    sheet.classList.toggle('on', open);
    document.getElementById('morebtn').setAttribute('aria-expanded', String(open));
  };
  sheet.onclick = (e) => { if (e.target === sheet) closeSheet(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

  // ── Phone: top bar with the page name and the two switches ──────────────
  const top = document.createElement('div');
  top.className = 'mobile-bar';
  top.innerHTML = `<span class="t">${t(pageKey)}</span>${bizBtns}`;
  const content = document.getElementById('content');
  content.insertBefore(top, content.firstChild);

  // The picker is drawn from this browser's cache first; this corrects it if a
  // number was added, renamed or removed somewhere else.
  void refreshLines();
}

/**
 * First visit on a new device: follow the language saved on the server instead of
 * defaulting to German. Runs once per tab and only when this browser has no
 * explicit choice of its own, so switching language here always wins afterwards.
 */
async function syncLangFromServer() {
  if (localStorage.getItem('dashLang')) return;      // this browser already chose
  if (sessionStorage.getItem('langSynced')) return;  // guard against a reload loop
  sessionStorage.setItem('langSynced', '1');
  try {
    const res = await fetch('/api/status');
    if (!res.ok) return;
    const d = await res.json();
    if (d.lang && d.lang !== LANG) {
      localStorage.setItem('dashLang', d.lang);
      location.reload();
    }
  } catch {
    /* stay on the default */
  }
}
syncLangFromServer();

/**
 * Business-aware API paths get `?biz=studio` added automatically (or `&biz=`
 * if the path already has a query string), so every page's own script just
 * calls api('/api/status') and never has to know BIZ exists. Paths that are
 * not business-specific (settings, catalog) simply ignore the extra param.
 */
// Every endpoint that answers differently per number. Forgetting one here does
// not fail loudly - it quietly serves PartyDekoMiet's data on the Studio's
// page, which is the one kind of mistake this dashboard must not make.
/**
 * Every endpoint whose answer depends on which number is selected.
 *
 * A missing entry does not fail, it lies: the Studio dashboard asked
 * /api/alerts/where without saying "studio" and was shown PartyDekoMiet's
 * alert number, which read as the Studio sending its alerts to the wrong
 * place. There is a test (biz-aware-endpoints) that fails when the server
 * learns to read `biz` on a route that is not on this list.
 */
const BIZ_AWARE_PREFIXES = [
  '/api/status', '/api/whatsapp', '/api/chats', '/api/bookings', '/api/calendar', '/api/test/chat',
  '/api/alerts/where', '/api/studio/services',
];
function withBiz(path) {
  if (BIZ === 'party') return path; // party is the default on every endpoint - no param needed
  if (!BIZ_AWARE_PREFIXES.some((p) => path.startsWith(p))) return path;
  return path + (path.includes('?') ? '&' : '?') + 'biz=' + BIZ;
}

/* ---------------------------------------------------------------------------
 * Showing that something is happening.
 *
 * This dashboard is real pages and real network calls, so there is always a
 * moment between a tap and anything changing. Unmarked, that moment reads as a
 * dead button and gets tapped again - which on a Confirm button is not a
 * cosmetic problem.
 *
 * Two cues, both automatic: a thin line across the top whenever a request or a
 * page change is in flight, and a spinner on the button that started it. No
 * call site has to remember to do either.
 * ------------------------------------------------------------------------- */

let inFlight = 0;

function progressBar() {
  let el = document.getElementById('progress');
  if (!el) {
    el = document.createElement('div');
    el.id = 'progress';
    document.body.appendChild(el);
  }
  return el;
}

let progressTimer = null;

/**
 * The bar waits before showing itself.
 *
 * Several pages poll every ten seconds, and a bar that flashed on every poll
 * would be a blinking light at the top of the screen all day - worse than no
 * feedback at all. A call that answers in under 180ms needed no reassurance
 * anyway; the ones worth marking are the ones that feel slow.
 */
function progressStart() {
  inFlight += 1;
  if (progressTimer) return;
  progressTimer = setTimeout(() => {
    progressTimer = null;
    if (inFlight <= 0) return;
    const el = progressBar();
    el.classList.add('on');
    // Creeps towards 90% - the last tenth is the answer arriving, which is the
    // only part we cannot predict.
    el.style.width = '20%';
    setTimeout(() => { if (inFlight > 0) el.style.width = '90%'; }, 250);
  }, 180);
}

function progressDone() {
  inFlight = Math.max(0, inFlight - 1);
  if (inFlight) return;
  if (progressTimer) { clearTimeout(progressTimer); progressTimer = null; }
  const el = progressBar();
  if (!el.classList.contains('on')) return; // it never became visible
  el.style.width = '100%';
  setTimeout(() => { el.classList.remove('on'); el.style.width = '0'; }, 220);
}

// The button under the pointer when a request starts: that is the one that
// should show the spinner.
let lastPressed = null;
document.addEventListener('mousedown', (e) => { lastPressed = e.target.closest('button'); }, true);
document.addEventListener('touchstart', (e) => { lastPressed = e.target.closest('button'); }, true);

// A page change is a wait like any other, and the longest one in the app.
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || link.target === '_blank') return;
  const href = link.getAttribute('href') || '';
  if (href.startsWith('/') && !href.startsWith('//')) progressStart();
}, true);

async function api(path, options) {
  const button = lastPressed;
  lastPressed = null;
  if (button) button.setAttribute('aria-busy', 'true');
  progressStart();
  try {
    const res = await fetch(withBiz(path), {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });
    if (res.status === 401) {
      location.replace('/login');
      throw new Error('unauthorised');
    }
    return await res.json();
  } finally {
    progressDone();
    // The button may have been replaced by a re-render in the meantime; that
    // is fine, the attribute goes with it.
    if (button) button.removeAttribute('aria-busy');
  }
}

/* ---------------------------------------------------------------------------
 * Lightbox: our own modal, in place of the browser's alert() and confirm().
 *
 * The native ones are the browser's chrome, not ours - unstyled, impossible to
 * make mobile-friendly, and on a phone they read like a browser warning rather
 * than part of this dashboard. They also block the page thread entirely, which
 * on WhatsApp pages can stall a poll mid-flight.
 *
 * Both return promises: say(...) resolves when dismissed, ask(...) resolves
 * true/false, so a call site changes from `if (!confirm(q)) return;` to
 * `if (!(await ask(q))) return;` and nothing else moves.
 * ------------------------------------------------------------------------- */

function closeBox(box, resolve, value) {
  box.classList.remove('on');
  // Let the fade finish before the node goes, or it vanishes mid-animation.
  setTimeout(() => box.remove(), 140);
  document.removeEventListener('keydown', box._onKey);
  resolve(value);
}

function lightbox({ title = '', message = '', confirmLabel, cancelLabel = null, danger = false }) {
  return new Promise((resolve) => {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = `
      <div class="lb-card" role="dialog" aria-modal="true">
        ${title ? `<h3>${escapeHtml(title)}</h3>` : ''}
        <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
        <div class="lb-actions">
          ${cancelLabel ? `<button class="ghost" data-act="cancel">${escapeHtml(cancelLabel)}</button>` : ''}
          <button class="${danger ? 'danger' : ''}" data-act="ok">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>`;

    box._onKey = (e) => {
      if (e.key === 'Escape') closeBox(box, resolve, false);
      if (e.key === 'Enter') closeBox(box, resolve, true);
    };
    box.querySelector('[data-act="ok"]').onclick = () => closeBox(box, resolve, true);
    const cancel = box.querySelector('[data-act="cancel"]');
    if (cancel) cancel.onclick = () => closeBox(box, resolve, false);
    // Clicking the backdrop is a cancel, but only the backdrop itself - a click
    // that started inside the card and drifted out must not dismiss it.
    box.onmousedown = (e) => { if (e.target === box) closeBox(box, resolve, false); };

    document.addEventListener('keydown', box._onKey);
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add('on'));
    box.querySelector('[data-act="ok"]').focus();
  });
}

/** Message with a single OK. Replaces alert(). */
function say(message, { title = '', danger = false } = {}) {
  return lightbox({ title, message, confirmLabel: t('lb_ok'), danger });
}

/** Yes/no question. Replaces confirm() - resolves true only on confirm. */
function ask(message, { title = '', confirmLabel = null, danger = true } = {}) {
  return lightbox({
    title,
    message,
    confirmLabel: confirmLabel || t('lb_yes'),
    cancelLabel: t('lb_cancel'),
    danger,
  });
}

/** Anything from the server goes through here before it reaches innerHTML. */
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * An empty list is a dead end unless it says what to do next. Every list page
 * uses this instead of a bare "nothing here" line, so the way forward is always
 * one tap away - including when the missing thing lives on another page.
 *
 * @param {object} o
 * @param {string} o.icon
 * @param {string} o.title
 * @param {string} [o.text]
 * @param {string} [o.actionLabel]
 * @param {string} [o.href]    another page; omit for an on-page button
 * @param {string} [o.onclick] name of a global function, for an on-page action
 */
function emptyState({ icon = '○', title, text = '', actionLabel = '', href = '', onclick = '' }) {
  const action = !actionLabel
    ? ''
    : href
      ? `<a class="primary" href="${href}">${escapeHtml(actionLabel)}</a>`
      : `<button class="primary" onclick="${escapeHtml(onclick)}()">${escapeHtml(actionLabel)}</button>`;
  return `<div class="card emptybox">
    <div class="ic">${icon}</div>
    <h3>${escapeHtml(title)}</h3>
    ${text ? `<p>${escapeHtml(text)}</p>` : ''}
    ${action}
  </div>`;
}

/**
 * A <select> over records from another page. When there are none, the dropdown
 * is useless on its own - it offers one empty choice and no way to fix that -
 * so this renders the hint and the link to the page that fills it.
 */
function pickerWithLink({ id, items, selected = '', href, addLabel, emptyText }) {
  const options = [`<option value="">–</option>`]
    .concat(items.map((i) => `<option value="${escapeHtml(i.id)}"${i.id === selected ? ' selected' : ''}>${escapeHtml(i.name)}</option>`))
    .join('');
  const hint = items.length
    ? `<div class="pickhint"><a href="${href}">+ ${escapeHtml(addLabel)}</a></div>`
    : `<div class="pickhint">${escapeHtml(emptyText)} <a href="${href}">${escapeHtml(addLabel)} →</a></div>`;
  return `<select id="${id}">${options}</select>${hint}`;
}
