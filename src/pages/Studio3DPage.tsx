import { useSearchParams } from 'react-router-dom';
import { ChassisSceneViewport } from '../components/three/ChassisSceneViewport';
import type { StudioVehicleId } from '../three/vehicles';

const VALID_IDS: StudioVehicleId[] = [
  'sleeper-coach',
  'school-bus',
  'closed-container',
  'mining-tipper',
  'refrigerated',
];

export function Studio3DPage() {
  const [searchParams] = useSearchParams();
  const param = searchParams.get('vehicle') as StudioVehicleId | null;
  const initialVehicle = param && VALID_IDS.includes(param) ? param : 'sleeper-coach';
  const initialLiveryId = searchParams.get('liveryId');

  return <ChassisSceneViewport initialVehicle={initialVehicle} initialLiveryId={initialLiveryId} />;
}
