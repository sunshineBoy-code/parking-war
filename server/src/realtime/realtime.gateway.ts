import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';

export interface RealtimeEventPayload {
  type: 'PARKED_ON_YOU' | 'TICKETED' | 'FRIEND_REQUEST' | 'FRIEND_ACCEPTED';
  message: string;
  sound?: 'park' | 'ticket' | 'coin' | 'notify';
  coinsDelta?: number;
}

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        (client.handshake.query?.token as string);
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwtService.verify<{ sub: number }>(token, {
        secret: process.env.JWT_SECRET || 'parking-war-super-secret-key-change-in-prod',
      });
      client.data.userId = payload.sub;
      client.join(`user:${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(_client: Socket) {
    // Socket.io 自动清理 room
  }

  notifyUser(userId: number, payload: RealtimeEventPayload) {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('game:event', {
      ...payload,
      timestamp: new Date().toISOString(),
    });
  }
}
