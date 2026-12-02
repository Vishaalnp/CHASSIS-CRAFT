export interface NotificationPayload {
  _id: string;
  userId: string;
  type:
    | 'CHASSIS_PRICE_DROP'
    | 'NEW_CHASSIS_LISTING'
    | 'STAGE_UPDATED'
    | 'APPROVAL_NEEDED'
    | 'KYC_STATUS'
    | 'QUOTE_UPDATE'
    | 'LIVERY_SUBMITTED'
    | 'SYSTEM';
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface ProjectStageUpdatedPayload {
  projectId: string;
  projectCode: string;
  stageNumber: number;
  stageName: string;
  status: string;
  updatedBy: string;
  updatedAt: string;
}

export interface FeatureFlagUpdatedPayload {
  key: string;
  enabled: boolean;
  updatedBy: string;
}

export interface ChatMessagePayload {
  _id: string;
  threadId: string;
  projectId: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface PublicStatsPayload {
  verifiedWorkshops: number;
  districtsCovered: number;
  buildsInProgress: number;
  buildsDelivered: number;
}

export interface ServerToClientEvents {
  'stats:update': (payload: PublicStatsPayload) => void;
  'notification:new': (payload: NotificationPayload) => void;
  'rfq:created': (payload: { rfqId: string; projectId: string; customerName: string }) => void;
  'rfq:status': (payload: { rfqId: string; manufacturerId: string; status: string }) => void;
  'quote:sent': (payload: { quoteId: string; projectId: string; manufacturerId: string }) => void;
  'quote:revised': (payload: { quoteId: string; version: number }) => void;
  'quote:accepted': (payload: { quoteId: string; projectId: string }) => void;
  'project:stage_updated': (payload: ProjectStageUpdatedPayload) => void;
  'project:media_added': (payload: { projectId: string; stageNumber: number; url: string }) => void;
  'project:delay_reported': (payload: { projectId: string; stageNumber: number; reason: string }) => void;
  'changerequest:created': (payload: { changeRequestId: string; projectId: string; title: string }) => void;
  'changerequest:decided': (payload: { changeRequestId: string; projectId: string; status: string }) => void;
  'payment:captured': (payload: { paymentId: string; projectId: string; amountINR: number }) => void;
  'payment:failed': (payload: { projectId: string; reason: string }) => void;
  'message:new': (payload: ChatMessagePayload) => void;
  'message:read': (payload: { threadId: string; userId: string; messageId: string }) => void;
  'typing:start': (payload: { threadId: string; userId: string; userName: string }) => void;
  'typing:stop': (payload: { threadId: string; userId: string }) => void;
  'presence:update': (payload: { room: string; onlineUserIds: string[] }) => void;
  'inventory:low_stock': (payload: { manufacturerId: string; sku: string; stockQty: number }) => void;
  'kyc:status': (payload: { manufacturerId: string; status: string }) => void;
  'dispute:updated': (payload: { disputeId: string; status: string }) => void;
  'flags:updated': (payload: FeatureFlagUpdatedPayload) => void;
  'livery:submitted': (payload: {
    liveryId: string;
    designCode: string;
    title: string;
    vehicleId: string;
    creatorName: string;
    manufacturerId: string | null;
  }) => void;
}

export interface ClientToServerEvents {
  'room:join': (
    room: string,
    ack?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:leave': (room: string) => void;
  'auth:refresh': (
    token: string,
    ack?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'typing:start': (payload: { threadId: string }) => void;
  'typing:stop': (payload: { threadId: string }) => void;
}
