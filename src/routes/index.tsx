import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/game/components/GameShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ascension Engine" },
      {
        name: "description",
        content: "Ascension Engine — a browser game built with TypeScript and React.",
      },
      { property: "og:title", content: "Ascension Engine" },
      {
        property: "og:description",
        content: "Ascension Engine — a browser game built with TypeScript and React.",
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
