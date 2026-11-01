import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/game/components/GameShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ascension Forge" },
      {
        name: "description",
        content: "Restore your manor, explore nine fantasy regions, battle through dungeons, and train evolving companions in Ascension Forge.",
      },
      { property: "og:title", content: "Ascension Forge" },
      {
        property: "og:description",
        content: "Restore your manor, explore nine fantasy regions, battle through dungeons, and train evolving companions in Ascension Forge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <GameShell />;
}
