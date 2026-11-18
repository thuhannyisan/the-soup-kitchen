import {KitchenWorkspace} from '../dist/src/KitchenWorkspace.js';

// Existing cooking/serving tests start with seated customers. Arrival tests use
// a fresh KitchenWorkspace and exercise the real entrance-to-chair simulation.
export function seatedWorkspace(){
  const workspace=new KitchenWorkspace();
  for(const spot of workspace.diningSpots)spot.customerId=`fixture-${spot.id}`;
  return workspace;
}
