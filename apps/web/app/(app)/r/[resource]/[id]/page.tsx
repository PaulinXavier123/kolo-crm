import View from './view';

// Hébergement statique : une seule page générée pour cette route ; la valeur réelle est lue dans l'adresse (lib/route.ts).
export function generateStaticParams() { return [{ resource: '_', id: '_' }]; }

export default function Page() { return <View />; }
