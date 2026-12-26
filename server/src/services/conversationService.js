import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { forbidden, notFound, unprocessable } from '../utils/errors.js';
import { idsEqual } from '../authz/policies.js';
import { notifyUser } from './notificationService.js';

function isParticipant(conversation, userId) {
  return conversation.participants.some((id) => idsEqual(id, userId));
}

export async function createConversation({
  organizationId,
  userId,
  participantId,
  itemId,
  loanId,
}) {
  if (idsEqual(userId, participantId)) {
    throw unprocessable('Cannot start a conversation with yourself');
  }
  const other = await User.findById(participantId);
  if (!other) throw notFound('User not found');

  const existing = await Conversation.findOne({
    organization: organizationId,
    participants: { $all: [userId, participantId], $size: 2 },
    ...(itemId ? { item: itemId } : {}),
  });
  if (existing) return existing;

  return Conversation.create({
    organization: organizationId,
    participants: [userId, participantId],
    item: itemId,
    loan: loanId,
  });
}

export async function listConversations(userId, organizationId) {
  return Conversation.find({
    organization: organizationId,
    participants: userId,
  })
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .populate('participants', 'name')
    .populate('item', 'title');
}

export async function getConversation(conversationId, userId, organizationId) {
  const conversation = await Conversation.findById(conversationId)
    .populate('participants', 'name')
    .populate('item', 'title');
  if (!conversation) throw notFound('Conversation not found');
  if (organizationId && conversation.organization.toString() !== organizationId.toString()) {
    throw notFound('Conversation not found');
  }
  if (!isParticipant(conversation, userId)) {
    throw forbidden('Not a participant in this conversation');
  }
  return conversation;
}

export async function listMessages(conversationId, userId, organizationId) {
  await getConversation(conversationId, userId, organizationId);
  return Message.find({ conversation: conversationId })
    .sort({ createdAt: 1 })
    .populate('sender', 'name');
}

export async function sendMessage(conversationId, userId, organizationId, body) {
  const conversation = await getConversation(conversationId, userId, organizationId);
  const message = await Message.create({
    conversation: conversationId,
    sender: userId,
    body,
    readBy: [userId],
  });
  conversation.lastMessageAt = new Date();
  await conversation.save();

  const recipient = conversation.participants.find((p) => !idsEqual(p._id || p, userId));
  if (recipient) {
    await notifyUser({
      userId: recipient._id || recipient,
      organizationId,
      type: 'message',
      title: 'New message',
      body: 'You received a new campus message.',
      data: { conversationId },
    }).catch(() => {});
  }
  return message.populate('sender', 'name');
}

export async function markConversationRead(conversationId, userId, organizationId) {
  await getConversation(conversationId, userId, organizationId);
  await Message.updateMany(
    { conversation: conversationId, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId } },
  );
}
