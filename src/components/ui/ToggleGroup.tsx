import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { getCalm, setCalm, getDensity, setDensity, getZenSize, setZenSize, applyPrefsToRoot, type Density, type ZenSize } from "@/lib/prefs";

export default function ToggleGroup() {
  const [calm, setCalmState] = useState<boolean>(getCalm());
  const [density, setDensityState] = useState<Density>(getDensity());
  const [zen, setZen] = useState<ZenSize>(getZenSize());

  useEffect(() => {
    setCalm(calm);
    setDensity(density);
    applyPrefsToRoot();
  }, [calm, density, zen]);

  return (
    <div className="flex items-center gap-3" aria-label="Display preferences">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Calm</span>
        <Switch checked={calm} onCheckedChange={setCalmState} aria-label="Toggle Calm Mode" />
      </div>
      <div className="flex items-center gap-1" role="group" aria-label="Zen size">
        <Button
          type="button"
          variant={zen === 'normal' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setZen('normal')}
          aria-pressed={zen === 'normal'}
          aria-label="Normal size"
        >
          Normal
        </Button>
        <Button
          type="button"
          variant={zen === 'large' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setZen('large')}
          aria-pressed={zen === 'large'}
          aria-label="Large size"
        >
          Large
        </Button>
      </div>
      <div className="flex items-center gap-1" role="group" aria-label="Density">
        <Button
          type="button"
          variant={density === 'comfort' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setDensityState('comfort')}
          aria-pressed={density === 'comfort'}
          aria-label="Comfort density"
        >
          Comfort
        </Button>
        <Button
          type="button"
          variant={density === 'compact' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setDensityState('compact')}
          aria-pressed={density === 'compact'}
          aria-label="Compact density"
        >
          Compact
        </Button>
      </div>
    </div>
  );
}
