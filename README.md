# Who's that voice actor?

[va-finder.vercel.app](https://va-finder.vercel.app/)

* Search anime by English or Japanese title, character or voice actor.
* Select a character to see who voices them and explore their other roles.
* Connect MyAnimeList to show only anime you've completed.

<img src="media/main_page.png" alt="Browse popular anime" width="600">

<details>
<summary>Characters, voice actors and MyAnimeList</summary>

<img src="media/characters.png" alt="Choose a character" width="600">
<img src="media/voice_actor_roles.png" alt="Explore other roles" width="600">
<img src="media/mal_username.png" alt="Connect MyAnimeList" width="600">

</details>

## Docker

From the repository root, run

```sh
docker compose build
docker compose up
```

Open [localhost:3000](http://localhost:3000).

## Local development

Use Node.js 24.

```sh
cd frontend
npm ci
npm run dev
```

For a production build, run `npm run build` followed by `npm start`.

## MyAnimeList

Browsing works without a key. To import a public completed list, add your [MyAnimeList client ID](https://myanimelist.net/apiconfig) to `.env` in the repository root for Docker or `frontend/.env.local` for Node.js.

```dotenv
MAL_CLIENT_ID=your_client_id
```

## Vercel

Set the project root to `frontend` and select TanStack Start with Node.js 24. Leave the output directory on automatic. Add `MAL_CLIENT_ID` to the project environment variables if needed. The app now includes the API, so you can remove the old `REACT_APP_BASE_URL` setting.

The former `va-finder-backend` project skips Git deployments via `backend/vercel.json`. Only `frontend` needs to deploy.
