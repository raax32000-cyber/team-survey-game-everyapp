import { defineEveryApp } from "@every-app/sdk";

export default defineEveryApp({
  id: "team-survey-game",
  name: "Team Survey Game",
  description:
    "A party game for two teams who buzz in from their phones to guess the most popular survey answers.",
  resources: {
    d1: ["DB"],
    // One instance per room code: the live game and its players' WebSockets.
    durableObjects: [{ name: "GAME_ROOM", className: "GameRoom" }],
  },
});
