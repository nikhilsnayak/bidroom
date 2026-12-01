import { RoomId, RoomRole, RoomView, Rupees } from '@bidroom/contracts/modules/Room';
import { Duration } from 'effect';

export const roomId = RoomId.make('r'.repeat(22));

export const waitingRoom = (role: RoomRole = RoomRole.cases.Host.make({})): RoomView => ({
  roomId,
  status: 'Waiting',
  title: 'Vintage lamp',
  terms: {
    startingPrice: Rupees.make(500),
    minimumRaise: Rupees.make(10),
    duration: Duration.minutes(5),
  },
  bidders: [],
  role,
});
