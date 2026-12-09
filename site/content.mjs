// Text of the voimoapp.com pages (English and Finnish). site/build.mjs turns it into HTML.
// Keep both languages in step: every key in `en` exists in `fi`.

export const NAV = {
  en: { features: 'Features', pricing: 'Pricing', roadmap: 'Roadmap', about: 'About' },
  fi: { features: 'Ominaisuudet', pricing: 'Hinnat', roadmap: 'Kehityssuunnitelma', about: 'Tietoa' },
};

export const HOME = {
  en: {
    title: 'Voimo — Training & Nutrition',
    h1a: 'Train harder,', h1b: 'eat smarter',
    desc: 'Strength training, food tracking and coaching in one simple but smart app. Made in Finland.',
    tag: 'Training, nutrition and coaching in one simple but smart app.',
    soon: ['In testing on Google Play and iPhone', 'Public launch coming soon'],
    cta: 'Get notified at launch', more: 'See all features', getApp: 'Get the app', stores: 'Coming to iPhone and Android',
    twoH: 'One app instead of two',
    twoP: 'Most people use one app for the gym and another for food. In Voimo they work together: training days get more calories, your readiness shapes the next workout, and the coach sees both.',
    highlights: [
      ['🏋️', 'Train smarter', 'Fast workout logging with weight suggestions, programs and a live workout on your lock screen.'],
      ['🥗', 'Eat with a plan', 'Finnish store products, a barcode scanner, 38 recipes and week plans that fit your targets.'],
      ['🧭', 'A coach that adapts', 'Targets that learn from your real weight trend, and clear advice from your own data.'],
      ['🌙', 'Listens to your body', 'Daily readiness check, optional cycle-aware advice and gut-health tools.'],
      ['🔥', 'Stay motivated', 'Streaks, badges, strength levels and weekly recaps.'],
      ['🇫🇮', 'Made in Finland', 'In English, Finnish and Swedish. Built around Nordic food and everyday life.'],
    ],
    privH: 'Private by design',
    privP: 'Voimo works fully without an account — your data stays on your phone. An optional free account backs it up on servers in the EU. No ads, and we never sell your data.',
    nextH: 'Built in the open', nextP: 'See what just shipped and what comes next, and tell us what you want.', nextCta: 'View the roadmap',
  },
  fi: {
    title: 'Voimo — Treeni & ravinto',
    h1a: 'Treenaa kovemmin,', h1b: 'syö fiksummin',
    desc: 'Voimaharjoittelu, ruokapäiväkirja ja valmennus yhdessä yksinkertaisessa mutta fiksussa sovelluksessa. Suomalainen.',
    tag: 'Treeni, ravinto ja valmennus yhdessä yksinkertaisessa mutta fiksussa sovelluksessa.',
    soon: ['Testissä Google Playssa ja iPhonella', 'Julkaisu pian'],
    cta: 'Ilmoita minulle julkaisusta', more: 'Katso kaikki ominaisuudet', getApp: 'Lataa sovellus', stores: 'Tulossa iPhonelle ja Androidille',
    twoH: 'Yksi sovellus kahden sijaan',
    twoP: 'Useimmat käyttävät yhtä sovellusta saliin ja toista ruokaan. Voimossa ne toimivat yhdessä: treenipäivinä saat enemmän kaloreita, palautumisesi ohjaa seuraavaa treeniä ja valmentaja näkee molemmat.',
    highlights: [
      ['🏋️', 'Treenaa fiksummin', 'Nopea treenien kirjaus, painoehdotukset, ohjelmat ja käynnissä oleva treeni lukitusnäytöllä.'],
      ['🥗', 'Syö suunnitelmallisesti', 'Suomalaiset kauppojen tuotteet, viivakoodinlukija, 38 reseptiä ja viikkosuunnitelmat tavoitteidesi mukaan.'],
      ['🧭', 'Mukautuva valmentaja', 'Tavoitteet, jotka oppivat todellisesta painokehityksestäsi, ja selkeät neuvot omista tiedoistasi.'],
      ['🌙', 'Kuuntelee kehoasi', 'Päivittäinen valmiuskysely, halutessasi kuukautiskierron huomiointi ja suoliston hyvinvoinnin työkalut.'],
      ['🔥', 'Pysy motivoituneena', 'Putket, merkit, voimatasot ja viikkoyhteenvedot.'],
      ['🇫🇮', 'Suomalainen', 'Suomeksi, ruotsiksi ja englanniksi. Tehty pohjoismaiseen ruokaan ja arkeen.'],
    ],
    privH: 'Yksityisyys edellä',
    privP: 'Voimo toimii täysin ilman tiliä – tietosi pysyvät puhelimessasi. Vapaaehtoinen ilmainen tili varmuuskopioi ne EU:ssa sijaitseville palvelimille. Ei mainoksia, eikä tietojasi myydä.',
    nextH: 'Kehitetään avoimesti', nextP: 'Katso, mitä juuri julkaistiin ja mitä on tulossa – ja kerro, mitä sinä haluat.', nextCta: 'Katso kehityssuunnitelma',
  },
};

// Feature page: sections of [title, intro, bullets]. "soon" marks what is built but not switched on yet.
export const FEATURES = {
  en: {
    title: 'Features — Voimo', h1: 'Everything in <em>Voimo</em>',
    lead: 'Training, food and recovery in one app, built to work together.',
    soonLabel: 'coming soon',
    shots: ['2-workout', '3-diet', '7-recipe', '4-coach', '1-today', null],
    sections: [
      ['🏋️ Training', 'Log fast, and let the app handle the progression.', [
        'Log sets, reps, weight and effort, with a rest timer',
        'Weight suggestions: when to add weight and when to hold',
        'Program builder for your goal, schedule, equipment and muscle focus',
        'Automatic deload weeks and plateau handling',
        'Live workout in the iPhone Dynamic Island, on the lock screen and as an Android notification',
        'Import a workout from your notes; review it before saving',
        'Running and cardio logging',
      ]],
      ['🥗 Nutrition', 'Track what you eat with foods you actually buy.', [
        'Finnish store products first in search, and a barcode scanner on iPhone and Android',
        'Nordic food database, plus meat cuts with adjustable fat %',
        'Log in grams or pieces, with a suggested amount that fits the meal',
        'Calories, protein, carbs, fat, fiber, vitamins and minerals',
        'Targets that adapt to your real weight trend, higher on training days',
      ]],
      ['🍲 Recipes and meal plans', 'Know what to cook, in the right amount.', [
        '38 recipes with filters: high protein, quick, vegetarian, vegan, Nordic',
        'Calories follow the portion size, with a suggested portion that fits your meal',
        'Week plans sized to your calories, with leftovers planned in',
        'A shopping list you can share',
        'Meal plans in 7 diet styles',
      ]],
      ['🧭 Coaching', 'Advice from your own data, in plain words.', [
        'Coach insights: your biggest wins, and what to eat more or less of',
        'Weekly recap, streaks, badges and strength levels',
        ['AI coach chat that knows your training and food', true],
        ['Import a workout from a photo of your notes or a screenshot', true],
        ['“What can I make?” — meals from what is in your fridge, sized to your day', true],
        ['Ate out? Describe the meal or paste the menu link, and get its nutrition', true],
      ]],
      ['🌙 Body and health', 'Training that listens to how you feel.', [
        'Daily readiness check: sleep, energy and soreness',
        'Optional cycle tracking with cycle-aware training advice',
        'Gut-health and histamine tools: symptom journal and food reactions',
        'Clear health and safety guidance; Voimo never suggests extreme diets',
      ]],
      ['🔒 Privacy', 'Your data is yours.', [
        'Works fully without an account; data stays on your phone',
        'Optional free account with backup and sync on EU servers',
        'Export and import a backup file at any time',
        'No ads, and your data is never sold',
        'English, Finnish and Swedish',
      ]],
    ],
  },
  fi: {
    title: 'Ominaisuudet — Voimo', h1: 'Kaikki, mitä <em>Voimo</em> osaa',
    lead: 'Treeni, ruoka ja palautuminen yhdessä sovelluksessa – suunniteltu toimimaan yhdessä.',
    soonLabel: 'tulossa',
    shots: ['2-workout', '3-diet', '7-recipe', '4-coach', '1-today', null],
    sections: [
      ['🏋️ Treeni', 'Kirjaa nopeasti ja anna sovelluksen hoitaa kehitys.', [
        'Kirjaa sarjat, toistot, painot ja rasittavuus lepoajastimen kanssa',
        'Painoehdotukset: milloin nostaa ja milloin pitää maltti',
        'Ohjelmanrakentaja tavoitteesi, aikataulusi, välineidesi ja painopisteesi mukaan',
        'Automaattiset kevennysviikot ja jumien käsittely',
        'Käynnissä oleva treeni iPhonen Dynamic Islandissa, lukitusnäytöllä ja Androidin ilmoituksena',
        'Tuo treeni muistiinpanoistasi ja tarkista se ennen tallennusta',
        'Juoksun ja kestävyysliikunnan kirjaus',
      ]],
      ['🥗 Ravinto', 'Seuraa syömistäsi tuotteilla, joita oikeasti ostat.', [
        'Suomalaiset kauppojen tuotteet hakutulosten kärjessä ja viivakoodinlukija iPhonella ja Androidilla',
        'Pohjoismainen ruokatietokanta ja lihan osat säädettävällä rasvaprosentilla',
        'Kirjaa grammoina tai kappaleina, ehdotetulla määrällä joka sopii ateriaan',
        'Kalorit, proteiini, hiilihydraatit, rasva, kuitu, vitamiinit ja kivennäisaineet',
        'Tavoitteet, jotka mukautuvat todelliseen painokehitykseesi – treenipäivinä enemmän',
      ]],
      ['🍲 Reseptit ja ateriasuunnitelmat', 'Tiedät mitä kokata – ja kuinka paljon.', [
        '38 reseptiä suodattimin: runsasproteiininen, nopea, kasvis, vegaaninen, pohjoismainen',
        'Kalorit seuraavat annoskokoa, ja saat ateriaasi sopivan annosehdotuksen',
        'Kaloreihisi mitoitetut viikkosuunnitelmat, tähteet mukaan suunniteltuina',
        'Jaettava ostoslista',
        'Ateriasuunnitelmat 7 ruokavaliotyyliin',
      ]],
      ['🧭 Valmennus', 'Neuvoja omista tiedoistasi, selkeällä kielellä.', [
        'Valmentajan havainnot: suurimmat onnistumisesi ja mitä syödä enemmän tai vähemmän',
        'Viikkoyhteenveto, putket, merkit ja voimatasot',
        ['Tekoälyvalmentaja, joka tuntee treenisi ja ruokasi', true],
        ['Tuo treeni kuvasta muistiinpanoistasi tai kuvakaappauksesta', true],
        ['”Mitä voin tehdä?” – ateriat jääkaappisi sisällöstä, mitoitettuna päivääsi', true],
        ['Söitkö ulkona? Kuvaile ateria tai liitä ruokalistan linkki, ja saat ravintoarvot', true],
      ]],
      ['🌙 Keho ja terveys', 'Treeniä, joka kuuntelee oloasi.', [
        'Päivittäinen valmiuskysely: uni, energia ja lihasarkuus',
        'Halutessasi kuukautiskierron seuranta ja siihen sopivat treenineuvot',
        'Suoliston ja histamiinin työkalut: oirepäiväkirja ja ruokareaktiot',
        'Selkeät terveys- ja turvallisuusohjeet; Voimo ei koskaan ehdota äärimmäisiä dieettejä',
      ]],
      ['🔒 Yksityisyys', 'Tietosi ovat sinun.', [
        'Toimii täysin ilman tiliä; tiedot pysyvät puhelimessasi',
        'Vapaaehtoinen ilmainen tili varmuuskopiolla ja synkronoinnilla EU-palvelimilla',
        'Vie ja tuo varmuuskopiotiedosto milloin tahansa',
        'Ei mainoksia, eikä tietojasi koskaan myydä',
        'Suomeksi, ruotsiksi ja englanniksi',
      ]],
    ],
  },
};

export const PRICING = {
  en: {
    title: 'Pricing — Voimo', h1: 'Free to use. <em>Premium when you want more.</em>',
    lead: 'The free app is complete for logging training and food. Premium adds the features that plan and adapt for you.',
    note: 'Premium starts with the public launch. During the test, everything is free.',
    free: { name: 'Free', price: '€0', per: 'forever', items: [
      'Workout logging, templates and weight suggestions', 'Food log with Finnish store products and barcode scanner',
      'Recipe starter set, water and fiber tracking', 'Readiness check, streaks and weekly recap', 'Backup, sync and export — always free'] },
    prem: { name: 'Premium', price: '€6.99', per: 'per month', year: 'or €49.99 a year (€4.17 a month)', items: [
      'AI coach chat that knows your data', 'Program builder and adaptive progression', 'Meal plans and the full recipe library with week plans',
      'Vitamins, minerals and adaptive calorie targets', 'AI photo import and “What can I make?”', 'Cycle-aware advice and gut-health tools'] },
    founding: 'Founding members: €29.99 for the first year for testers and early users.',
    trial: '7-day free trial of Premium.',
    faqH: 'Questions',
    faq: [
      ['Is the free version really free?', 'Yes. No ads and no time limit. Logging training and food, backups and sync stay free.'],
      ['Can I cancel any time?', 'Yes. Subscriptions run through Google Play or the App Store, and you cancel there with a tap.'],
      ['Do I need an account?', 'No. Voimo works fully without one. A free account only adds backup and sync between phones.'],
      ['Where is my data?', 'On your phone, and if you create an account, on servers in the EU. It is never sold.'],
    ],
  },
  fi: {
    title: 'Hinnat — Voimo', h1: 'Ilmainen käyttää. <em>Premium, kun haluat enemmän.</em>',
    lead: 'Ilmaisversio riittää treenien ja ruoan kirjaamiseen. Premium tuo ominaisuudet, jotka suunnittelevat ja mukautuvat puolestasi.',
    note: 'Premium alkaa julkaisun yhteydessä. Testin aikana kaikki on ilmaista.',
    free: { name: 'Ilmainen', price: '0 €', per: 'aina', items: [
      'Treenien kirjaus, pohjat ja painoehdotukset', 'Ruokapäiväkirja suomalaisilla kauppojen tuotteilla ja viivakoodinlukijalla',
      'Reseptien aloituspaketti, veden ja kuidun seuranta', 'Valmiuskysely, putket ja viikkoyhteenveto', 'Varmuuskopio, synkronointi ja vienti – aina ilmaisia'] },
    prem: { name: 'Premium', price: '6,99 €', per: 'kuukaudessa', year: 'tai 49,99 € vuodessa (4,17 € kuukaudessa)', items: [
      'Tekoälyvalmentaja, joka tuntee tietosi', 'Ohjelmanrakentaja ja mukautuva kehitys', 'Ateriasuunnitelmat ja koko reseptikirjasto viikkosuunnitelmineen',
      'Vitamiinit, kivennäisaineet ja mukautuvat kaloritavoitteet', 'Tekoälytuonti kuvasta ja ”Mitä voin tehdä?”', 'Kuukautiskierron huomiointi ja suoliston työkalut'] },
    founding: 'Perustajajäsenet: 29,99 € ensimmäiseltä vuodelta testaajille ja varhaisille käyttäjille.',
    trial: '7 päivän ilmainen Premium-kokeilu.',
    faqH: 'Kysymyksiä',
    faq: [
      ['Onko ilmaisversio oikeasti ilmainen?', 'On. Ei mainoksia eikä aikarajaa. Treenien ja ruoan kirjaus, varmuuskopiot ja synkronointi pysyvät ilmaisina.'],
      ['Voinko perua milloin tahansa?', 'Voit. Tilaukset hoidetaan Google Playn tai App Storen kautta, ja peruminen onnistuu siellä yhdellä napautuksella.'],
      ['Tarvitsenko tilin?', 'Et. Voimo toimii täysin ilman tiliä. Ilmainen tili tuo vain varmuuskopion ja synkronoinnin puhelinten välillä.'],
      ['Missä tietoni ovat?', 'Puhelimessasi ja, jos luot tilin, EU:ssa sijaitsevilla palvelimilla. Niitä ei koskaan myydä.'],
    ],
  },
};

// Roadmap columns: [heading, note, items]. Newest first in "shipped".
export const ROADMAP = {
  en: {
    title: 'Roadmap — Voimo', h1: 'Built <em>in the open</em>',
    lead: 'What just shipped, what we are building and what comes next. Voimo is built with its users: tell us what you want.',
    cols: [
      ['Just shipped', 'December 2026', [
        'Describe a meal or paste a lunch menu to log it, no AI needed', '32 new international recipes, 20 of them low-histamine',
        'Low-histamine week plans', 'Recipes open at the portion that fits your calories', 'Edit recipe ingredients, remembered next time',
        '“Goes well with” suggestions when you build a recipe', 'Drinks in ml and litres, and a cups setting', 'Search remembers the foods you log',
        'Kettlebell exercises and your own exercises', 'Barcode scanner on iPhone and Android', 'Finnish store products first in search',
        'Live workout in the Dynamic Island and lock screen', 'Recipe library, week plans and shopping list', 'Import workouts from your notes']],
      ['Building now', 'Next few weeks', [
        'Exercise library with animated how-to figures that show the working muscles', 'Levels and XP for every workout, PR and logged day',
        'Weekly training goal with a week streak', 'Monthly challenges and secret badges', 'Your year in Voimo: a shareable year in review',
        'AI coach chat with one-tap check-ins', 'AI meal estimate from a photo of your plate, a description or a menu link',
        'AI import from a photo', '“What can I make?” from your fridge', 'Premium and payments']],
      ['Next', 'Early 2027', [
        'Public launch on Google Play and the App Store', 'Founding-member offer', 'Share cards for PRs and weeks', 'Friends feed and cheers',
        'Exercise swaps when a machine is busy']],
      ['Ideas', 'Tell us what matters most', [
        'Program library (5/3/1, Upper/Lower…)', 'Progress photos', 'Share with your personal trainer',
        'Export to PDF for a coach or doctor', 'Notes per exercise', 'Sleep and stress sessions', 'Restaurant and takeaway guide']],
    ],
    askH: 'What should we build next?', askP: 'Vote for an idea or suggest your own. Every message is read.', askCta: 'Send a suggestion',
    askSubject: 'Voimo idea',
  },
  fi: {
    title: 'Kehityssuunnitelma — Voimo', h1: 'Kehitetään <em>avoimesti</em>',
    lead: 'Mitä juuri julkaistiin, mitä rakennetaan nyt ja mitä on tulossa. Voimoa kehitetään yhdessä käyttäjien kanssa: kerro, mitä haluat.',
    cols: [
      ['Juuri julkaistu', 'Joulukuu 2026', [
        'Kuvaile ateria tai liitä lounaslista ja kirjaa se, ilman tekoälyä', '32 uutta kansainvälistä reseptiä, joista 20 vähähistamiinisia',
        'Vähähistamiiniset viikkosuunnitelmat', 'Reseptit aukeavat kaloreihisi sopivana annoksena', 'Muokkaa reseptin aineksia, muistetaan ensi kerralla',
        '”Sopii yhteen” -ehdotukset reseptiä tehdessä', 'Juomat millilitroina ja litroina sekä kuppiasetus', 'Haku muistaa kirjaamasi ruoat',
        'Kahvakuulaliikkeet ja omat liikkeet', 'Viivakoodinlukija iPhonella ja Androidilla', 'Suomalaiset kauppojen tuotteet hakutulosten kärjessä',
        'Käynnissä oleva treeni Dynamic Islandissa ja lukitusnäytöllä', 'Reseptikirjasto, viikkosuunnitelmat ja ostoslista', 'Treenien tuonti muistiinpanoista']],
      ['Työn alla', 'Lähiviikot', [
        'Liikekirjasto animoiduilla ohjehahmoilla, jotka näyttävät työskentelevät lihakset', 'Tasot ja XP jokaisesta treenistä, ennätyksestä ja kirjatusta päivästä',
        'Viikkotavoite ja viikkoputki', 'Kuukauden haasteet ja salaiset merkit', 'Vuotesi Voimossa: jaettava vuosikatsaus',
        'Tekoälyvalmentaja ja yhden napautuksen pikakysymykset', 'Tekoälyn ateria-arvio lautasen kuvasta, kuvauksesta tai ruokalistan linkistä',
        'Tekoälytuonti kuvasta', '”Mitä voin tehdä?” jääkaapin sisällöstä', 'Premium ja maksut']],
      ['Seuraavaksi', 'Alkuvuosi 2027', [
        'Julkaisu Google Playssa ja App Storessa', 'Perustajajäsentarjous', 'Jakokortit ennätyksistä ja viikoista', 'Kaverisyöte ja kannustukset',
        'Liikkeen vaihto, kun laite on varattu']],
      ['Ideoita', 'Kerro, mikä on tärkeintä', [
        'Ohjelmakirjasto (5/3/1, ylä-/alavartalo…)', 'Edistymiskuvat', 'Jaa tiedot personal trainerillesi',
        'PDF-vienti valmentajalle tai lääkärille', 'Muistiinpanot liikkeittäin', 'Uni- ja stressiharjoitukset', 'Ravintola- ja noutoruokaopas']],
    ],
    askH: 'Mitä rakennamme seuraavaksi?', askP: 'Äänestä ideaa tai ehdota omaasi. Jokainen viesti luetaan.', askCta: 'Lähetä ehdotus',
    askSubject: 'Idea Voimoon',
  },
};

export const ABOUT = {
  en: {
    title: 'About — Voimo', h1: 'About <em>Voimo</em>',
    paras: [
      'Voimo is an independent app made in Helsinki, Finland. The name comes from voima, the Finnish word for strength.',
      'It started from a simple wish: one app for the gym and for food, that knows the foods we actually buy in Finland and speaks our language. Most apps do one of the two well, and none of them felt made for the Nordics.',
      'Voimo is built in the open with its testers. New features ship often, and what people ask for shapes what comes next.',
    ],
    promiseH: 'Our promise',
    promise: ['No ads, ever', 'Your data is never sold', 'Backup and sync stay free', 'Honest, evidence-based advice — no extreme diets'],
    contactH: 'Contact', contactP: 'Questions, ideas or feedback:',
  },
  fi: {
    title: 'Tietoa — Voimo', h1: 'Tietoa <em>Voimosta</em>',
    paras: [
      'Voimo on itsenäinen, Helsingissä tehty sovellus. Nimi tulee sanasta voima.',
      'Se sai alkunsa yksinkertaisesta toiveesta: yksi sovellus saliin ja ruokaan, joka tuntee Suomessa oikeasti ostettavat ruoat ja puhuu kieltämme. Useimmat sovellukset tekevät hyvin vain toisen, eikä mikään niistä tuntunut pohjoismaiselta.',
      'Voimoa kehitetään avoimesti yhdessä testaajien kanssa. Uusia ominaisuuksia julkaistaan usein, ja käyttäjien toiveet ohjaavat, mitä tehdään seuraavaksi.',
    ],
    promiseH: 'Lupauksemme',
    promise: ['Ei koskaan mainoksia', 'Tietojasi ei koskaan myydä', 'Varmuuskopio ja synkronointi pysyvät ilmaisina', 'Rehelliset, tutkittuun tietoon perustuvat neuvot – ei äärimmäisiä dieettejä'],
    contactH: 'Yhteystiedot', contactP: 'Kysymykset, ideat ja palaute:',
  },
};
