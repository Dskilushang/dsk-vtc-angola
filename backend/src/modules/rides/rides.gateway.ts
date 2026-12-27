import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { DispatchService } from '../dispatch/dispatch.service';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/realtime' })
export class RidesGateway {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly dispatchService: DispatchService) {}

  @SubscribeMessage('driver:online')
  handleDriverOnline(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tenantId: string; driverId: string },
  ) {
    client.join(`tenant:${payload.tenantId}:driver:${payload.driverId}`);
    return { status: 'ONLINE' };
  }

  @SubscribeMessage('driver:location')
  async handleDriverLocation(
    @MessageBody()
    payload: {
      tenantId: string;
      categoryCode: string;
      driverId: string;
      lat: number;
      lng: number;
      activeRideId?: string;
    },
  ) {
    await this.dispatchService.updateDriverLocation(
      payload.tenantId,
      payload.categoryCode,
      payload.driverId,
      payload.lat,
      payload.lng,
    );

    if (payload.activeRideId) {
      this.server.to(`ride:${payload.activeRideId}`).emit('ride:driver_moved', {
        driverId: payload.driverId,
        lat: payload.lat,
        lng: payload.lng,
        ts: Date.now(),
      });
    }
  }

  @SubscribeMessage('ride:submit_bid')
  handleDriverBid(
    @MessageBody()
    payload: {
      tenantId: string;
      rideId: string;
      driverId: string;
      driverName: string;
      vehicleModel: string;
      plateNumber: string;
      bidAmountAoa: number;
      etaMinutes: number;
    },
  ) {
    this.server.to(`ride:${payload.rideId}`).emit('ride:new_bid', payload);
    return { delivered: true };
  }
}
