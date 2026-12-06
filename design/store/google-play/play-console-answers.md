# Play Console: what to click and type

Work top to bottom. Listing texts and graphics are in `listing.md` and this folder.

---

## 1. Create the app
Play Console → **Create app**

| Field | Answer |
|---|---|
| App name | `Voimo: Training & Nutrition` |
| Default language | English (United Kingdom) – en-GB |
| App or game | App |
| Free or paid | **Free** (you can still sell a subscription later; a free app can never become paid) |
| Declarations | Tick both (Developer Programme Policies, US export laws) |

---

## 2. Dashboard → "Set up your app"

### Privacy policy
`https://voimoapp.com/privacy/`

### App access
**All functionality is available without any access restrictions.**
(The account is optional; everything works without signing in.)

### Ads
**No, my app does not contain ads.**

### Content rating
- Email: `hello.voimo@gmail.com`
- Category: **All other app types**
- Violence, fear, sexuality, language, gambling: **No** to all
- Controlled substances (alcohol, tobacco, drugs): **No**. Logging a food or drink doesn't count as promoting it.
- Users can interact or exchange content with each other: **No**
- Shares the user's current location with others: **No**
- Lets users buy digital goods: **No** (change this when Premium arrives)
- Web browser or search engine: **No**

You should get **PEGI 3 / Everyone**.

### Target audience and content
- Age groups: **18 and over** only. This keeps you out of the stricter children's rules, and calorie targets and cycle tracking are meant for adults anyway.
- Could the app unintentionally appeal to children? **No**

### News app
**No**

### COVID-19 contact tracing and status apps
**My app is not a publicly available COVID-19 app**

### Data safety
Data collection and security:
- Does your app collect or share any of the required user data types? **Yes**
- Is all user data encrypted in transit? **Yes**
- Account creation methods: **Username and other authentication** (email plus a one-time code). If asked for details, describe it as "Email and one-time code".
- Delete account URL: `https://voimoapp.com/delete-account/`
- Can users request that some data is deleted without deleting their account? **Yes** (Profile → Your data → Delete all data)

Data types. Tick only these:

| Category → type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Personal info → **Email address** | Yes | No | Optional | Account management, App functionality |
| Health and fitness → **Health info** (weight, body measurements, cycle, gut symptoms) | Yes | No | Optional | App functionality |
| Health and fitness → **Fitness info** (workouts, food log) | Yes | No | Optional | App functionality |
| App activity → **Other user-generated content** (notes, coach chat history in the backup) | Yes | No | Optional | App functionality |

For each type also answer:
- Is this data processed ephemerally? **No**
- Required or optional? **Users can choose whether this data is collected.** It's only stored with us if they create an account.

Why "not shared": Supabase (database) and Resend (login emails) are service providers working on your behalf. Under Google's rules that isn't "sharing".

Not collected by you, so don't tick these:
- Barcode lookups go to Open Food Facts as just the barcode number.
- The update check downloads a file from GitHub.
- No analytics, no ads, no location, no contacts.

### Government apps
**No**

### Financial features
**My app doesn't provide any financial features**

### Health apps
Tick:
- **Activity and fitness**
- **Nutrition and weight management**
- **Period tracking**

Don't tick any medical categories. Voimo is a wellness app, as the health notice says.

### Advertising ID
**No**. The app doesn't use the advertising ID.

---

## 3. Store listing (Grow → Store presence → Main store listing)
- App name, short and full description: `listing.md` (English)
- App icon: `icon-512.png`
- Feature graphic: `feature-graphic-en.png`
- Phone screenshots: `screenshot-en-1-today.png` … `screenshot-en-5-progress.png`, in order
- Add a translation: **Finnish (fi-FI)**, using the Finnish texts in `listing.md`, `feature-graphic-fi.png` and `screenshot-fi-*.png`

Store settings:
- Category: **Health & Fitness**
- Tags: Fitness, Nutrition, Workout tracker
- Email `hello.voimo@gmail.com`, website `https://voimoapp.com`

---

## 4. Closed test (needed before production on a personal account)
Testing → **Closed testing** → **Create track** (or use the default "Alpha").

1. **Countries:** Finland, plus any country your testers live in.
2. **Testers:** create an email list named `Voimo testers` and add at least **12 Gmail addresses**. Aim for 15–20, because some people won't opt in.
3. **Create release:** Play App Signing asks how to sign. Choose **"Use Google-generated key"** (the default). Your upload key is already set up in GitHub.
4. Upload the **.aab** file (see below). Release name: leave the default. Release notes: "First test version."
5. **Review release → Start rollout to Closed testing.**
6. Copy the **"Join on the web"** link and send it to your testers. Each tester must open it, tap **Become a tester**, then install from Play.
7. The 14 days start once **12 testers have opted in**. They need to keep the app installed. Ask them to open it a few times.

**Getting the .aab:**
1. Go to github.com/jimpsa/Forge → **Actions** → the newest "Build & release" run.
2. Scroll to **Artifacts** and download **voimo-play-bundle-…**. It's a zip; unzip it to get the `.aab`.

**Each later version:** every push builds a new bundle with a higher version number. In Closed testing → Create new release, upload the new .aab.

---

## 5. After 14 days
Dashboard → **Apply for production**. Google asks a few questions about the test, such as how testers used it and what you changed. Answer honestly and briefly. Approval usually takes a few days.
