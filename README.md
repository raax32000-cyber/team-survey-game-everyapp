# Team Survey Game

A party game for two teams: a host runs the board on one screen, players buzz in from their phones and guess the most popular answers to survey questions. Members can also write their own questions and practise alone.

Inspired by https://meenalatlesy.com

Built with [oss.new](https://oss.new) for [EveryApp](https://github.com/every-app/every-app).

## Features

- Write survey questions with 3–8 ranked answers, points and other accepted spellings, kept private or shared with the team, next to a read-only starter pack.
- Host a room with a 6-digit code and invite link, let members join a team, move players and start.
- Play live rounds: face-off buzzer, play or pass, three strikes, steals, judged by the host.
- See team scores with double points in the last two rounds, the winner, the best player per team and a history of past games.
- Practise alone on a board that checks typed guesses on the server.

Left out: accounts and sign-in, which your Gateway handles; native apps and offline play; paid plans; avatars, sounds and animations; a large maintained question bank; translations and share extras.

## Setup

Install from the release through your EveryApp Gateway. It creates the database and the room storage; there are no secrets or settings to fill in.

To work on it:

```sh
pnpm install
pnpm dev          # local run behind a local Gateway
pnpm test         # unit tests
pnpm run deploy   # ship to your Cloudflare account
```

The packaged-release checks in `checks/` run with the oss.new runtime. Real deployment and multi-device play over the internet were not part of local testing.

## Limitations

- A room holds up to 16 players.
- Teams are fixed once the game starts.
- The host's screen lists every answer for judging, so it isn't meant to be shown to players.
- Finished games are saved; a room closed before the last round leaves no history.
