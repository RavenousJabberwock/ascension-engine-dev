import { useState } from "react";
import { Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { FocusGame } from "./FocusGame";

export function OptionalChallenge({ title, ability = "intellect", reward, disabled = false, onDone }: {
  title: string; ability?: string; reward: string; disabled?: boolean; onDone: (bonus: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <Button size="sm" variant="outline" disabled={disabled} onClick={() => setOpen(true)}><Gamepad2 className="size-4" />{title}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogTitle>{title}</DialogTitle>
        <FocusGame ability={ability} reward={reward} onCancel={() => setOpen(false)} onDone={(bonus) => { setOpen(false); onDone(bonus); }} />
      </DialogContent>
    </Dialog>
  </>;
}