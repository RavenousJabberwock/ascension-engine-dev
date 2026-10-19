import { createFileRoute } from "@tanstack/react-router";
import { GameShell } from "@/game/components/GameShell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ascension Engine" },
      {
        name: "description",
        content: "Create a fantasy household, restore your manor, explore the Manor Marches, and master powerful classes in Ascension Engine.",
      },
      { property: "og:title", content: "Ascension Engine" },
      {
        property: "og:description",
        content: "Create a fantasy household, restore your manor, explore the Manor Marches, and master powerful classes in Ascension Engine.",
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
