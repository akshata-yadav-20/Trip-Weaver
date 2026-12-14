import { ApiError } from '../utils/http.js';
import { cleanText, cleanMultiline, isoDate, decimalNumber, intNumber, oneOf } from '../utils/validate.js';
import { generateToken, randomId } from '../utils/crypto.js';
import { DESTINATION_BY_ID } from '../data/content.js';

const VOTE_TYPES = ['destination', 'transport', 'stay', 'activity', 'date'];
const MAX_MEMBERS = 16;

function inviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(7));
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
}

function addDays(iso, offset) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

export class GroupService {
  constructor({ db, user, baseDataStore = null }) {
    this.db = db;
    this.user = user;
    this.baseDataStore = baseDataStore;
    this.profileTable = 'users';
  }

  requireUser() {
    if (!this.user) throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to use group planning.');
  }

  async displayName(userId) {
    if (!userId) return 'Traveller';
    try {
      const rows = await this.db.list(this.profileTable, { filters: { id: userId }, limit: 1 });
      const row = rows[0];
      return row?.fullName || row?.email || 'Traveller';
    } catch {
      return 'Traveller';
    }
  }

  async members(groupId) {
    const rows = await this.db.list('group_members', { filters: { groupId } });
    return Promise.all(rows.map(async (member) => ({
      ...member,
      name: await this.displayName(member.userId),
      isYou: member.userId === this.user?.id
    })));
  }

  async requireMember(groupId) {
    this.requireUser();
    const group = await this.db.getById('travel_groups', groupId);
    if (!group) throw new ApiError(404, 'GROUP_NOT_FOUND', 'That travel group was not found.');
    const members = await this.db.list('group_members', { filters: { groupId } });
    const me = members.find((member) => member.userId === this.user.id);
    if (!me && group.ownerId !== this.user.id && this.user.role !== 'admin') {
      throw new ApiError(403, 'FORBIDDEN', 'Join this group before viewing its plan.');
    }
    return { group, members, role: group.ownerId === this.user.id ? 'owner' : me?.role || 'member' };
  }

  async list() {
    this.requireUser();
    const memberships = await this.db.list('group_members', { filters: { userId: this.user.id } });
    const groupIds = new Set(memberships.map((row) => row.groupId));
    const groups = await this.db.list('travel_groups', {});
    const mine = groups.filter((group) => groupIds.has(group.id) || group.ownerId === this.user.id);
    return Promise.all(mine.map(async (group) => {
      const members = await this.members(group.id);
      return {
        ...group,
        role: group.ownerId === this.user.id ? 'owner' : 'member',
        memberCount: members.length,
        members: members.slice(0, 5)
      };
    }));
  }

  async create(input) {
    this.requireUser();
    const name = cleanText(input.name, { field: 'Group name', required: true, min: 3, max: 100 });
    const destinationId = input.destinationId && DESTINATION_BY_ID[input.destinationId] ? input.destinationId : null;
    const startDate = isoDate(input.startDate, { field: 'Start date' });
    const endDate = isoDate(input.endDate, { field: 'End date' });
    if (endDate < startDate) throw new ApiError(400, 'VALIDATION_ERROR', 'End date must be after the start date.');
    const destination = destinationId ? DESTINATION_BY_ID[destinationId] : null;
    const group = await this.db.create('travel_groups', {
      name,
      ownerId: this.user.id,
      destinationId,
      startDate,
      endDate,
      inviteCode: inviteCode(),
      coverImage: destination?.heroImage || null,
      description: cleanMultiline(input.description, { field: 'Description', max: 1000 }),
      currency: 'INR',
      status: 'planning'
    });
    await this.db.create('group_members', { groupId: group.id, userId: this.user.id, role: 'owner', status: 'active' });
    return this.get(group.id);
  }

  async get(id) {
    const { group, members, role } = await this.requireMember(id);
    const [votes, expenses] = await Promise.all([
      this.db.list('group_votes', { filters: { groupId: id } }),
      this.db.list('group_expenses', { filters: { groupId: id } })
    ]);
    const nameMap = new Map(members.map((member) => [member.userId, member.name]));
    const voteResults = this.tallyVotes(votes.map((vote) => ({ ...vote, voterName: nameMap.get(vote.userId) || 'Traveller' })));
    const enrichedExpenses = expenses.map((expense) => ({
      ...expense,
      paidByName: nameMap.get(expense.userId) || 'Traveller',
      splitNames: (expense.splitWith || []).map((userId) => nameMap.get(userId) || 'Traveller')
    }));
    return {
      ...group,
      role,
      members,
      votes: votes.map((vote) => ({ ...vote, voterName: nameMap.get(vote.userId) || 'Traveller' })),
      voteResults,
      expenses: enrichedExpenses,
      settlement: this.settle(group, members, expenses),
      currentUserVotes: votes.filter((vote) => vote.userId === this.user.id)
    };
  }

  tallyVotes(votes) {
    const result = {};
    for (const type of VOTE_TYPES) {
      const typed = votes.filter((vote) => vote.optionType === type);
      if (!typed.length) continue;
      const map = new Map();
      for (const vote of typed) {
        const key = vote.optionId;
        if (!map.has(key)) map.set(key, { optionId: key, optionLabel: vote.optionLabel, count: 0, voters: [] });
        const entry = map.get(key);
        entry.count += 1;
        entry.voters.push(vote.voterName || 'Traveller');
      }
      const options = [...map.values()].sort((a, b) => b.count - a.count || a.optionLabel.localeCompare(b.optionLabel));
      const top = options[0]?.count || 0;
      result[type] = {
        options,
        totalVotes: typed.length,
        leaders: options.filter((option) => option.count === top).map((option) => option.optionLabel),
        tie: options.filter((option) => option.count === top).length > 1
      };
    }
    return result;
  }

  async vote(groupId, input) {
    const { members } = await this.requireMember(groupId);
    if (members.length > MAX_MEMBERS) throw new ApiError(400, 'GROUP_LIMIT', 'This group has reached its member limit.');
    const optionType = oneOf(input.optionType, VOTE_TYPES, { field: 'Vote type' });
    const optionId = cleanText(input.optionId, { field: 'Option', required: true, max: 80 });
    const optionLabel = cleanText(input.optionLabel || optionId, { field: 'Option label', required: true, max: 120 });
    await this.db.removeWhere('group_votes', { groupId, userId: this.user.id, optionType });
    await this.db.create('group_votes', { groupId, userId: this.user.id, optionType, optionId, optionLabel });
    return this.get(groupId);
  }

  async clearVote(groupId, optionType) {
    await this.requireMember(groupId);
    await this.db.removeWhere('group_votes', { groupId, userId: this.user.id, optionType });
    return this.get(groupId);
  }

  async join(code) {
    this.requireUser();
    const invite = cleanText(code, { field: 'Invite code', required: true, min: 4, max: 20 }).toUpperCase();
    // Invite lookup and self-enrolment use the service-role store in Supabase
    // mode: a non-member cannot read the group yet, and this operation only
    // acts on the code the caller already supplied.
    const lookupDb = this.db.isSupabase && this.baseDataStore ? this.baseDataStore.publicStore() : this.db;
    const groups = await lookupDb.list('travel_groups', { filters: { inviteCode: invite }, limit: 1 });
    const group = groups[0];
    if (!group) throw new ApiError(404, 'INVITE_NOT_FOUND', 'No group matches that invite code.');
    const existing = await lookupDb.list('group_members', { filters: { groupId: group.id, userId: this.user.id } });
    if (existing.length) return this.get(group.id);
    const all = await lookupDb.list('group_members', { filters: { groupId: group.id } });
    if (all.length >= MAX_MEMBERS) throw new ApiError(400, 'GROUP_FULL', 'This group is full.');
    await lookupDb.create('group_members', { groupId: group.id, userId: this.user.id, role: 'member', status: 'active' });
    return this.get(group.id);
  }

  async update(id, input) {
    const { role } = await this.requireMember(id);
    if (role !== 'owner' && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Only the owner can edit this group.');
    const patch = {};
    if (input.name !== undefined) patch.name = cleanText(input.name, { field: 'Group name', required: true, min: 3, max: 100 });
    if (input.description !== undefined) patch.description = cleanMultiline(input.description, { field: 'Description', max: 1000 });
    if (input.startDate !== undefined && input.endDate !== undefined) {
      const startDate = isoDate(input.startDate, { field: 'Start date' });
      const endDate = isoDate(input.endDate, { field: 'End date' });
      if (endDate < startDate) throw new ApiError(400, 'VALIDATION_ERROR', 'End date must be after the start date.');
      patch.startDate = startDate;
      patch.endDate = endDate;
    }
    if (input.destinationId !== undefined) {
      if (input.destinationId && !DESTINATION_BY_ID[input.destinationId]) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown destination.');
      patch.destinationId = input.destinationId || null;
      patch.coverImage = input.destinationId ? DESTINATION_BY_ID[input.destinationId].heroImage : null;
    }
    const group = await this.db.update('travel_groups', id, patch);
    return { ...group, ...(await this.get(id)) };
  }

  async removeMember(groupId, userId) {
    const { group, role } = await this.requireMember(groupId);
    if (role !== 'owner' && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Only the group owner can remove members.');
    if (userId === group.ownerId) throw new ApiError(400, 'OWNER_PROTECTED', 'The owner cannot be removed from the group.');
    await this.db.removeWhere('group_members', { groupId, userId });
    await this.db.removeWhere('group_votes', { groupId, userId });
    return this.get(groupId);
  }

  async remove(groupId) {
    const { group, role } = await this.requireMember(groupId);
    if (role !== 'owner' && this.user.role !== 'admin') throw new ApiError(403, 'FORBIDDEN', 'Only the owner can delete this group.');
    await Promise.all([
      this.db.removeWhere('group_members', { groupId }),
      this.db.removeWhere('group_votes', { groupId }),
      this.db.removeWhere('group_expenses', { groupId })
    ]);
    await this.db.remove('travel_groups', group.id);
    return { deleted: true };
  }

  async addExpense(groupId, input) {
    const { members } = await this.requireMember(groupId);
    const memberIds = new Set(members.map((member) => member.userId));
    const splitWith = Array.isArray(input.splitWith) && input.splitWith.length ? input.splitWith : [...memberIds];
    if (splitWith.some((id) => !memberIds.has(id))) throw new ApiError(400, 'VALIDATION_ERROR', 'Splits can only include group members.');
    const expense = await this.db.create('group_expenses', {
      groupId,
      userId: this.user.id,
      description: cleanText(input.description, { field: 'Description', required: true, min: 2, max: 160 }),
      amount: decimalNumber(input.amount, { field: 'Amount', min: 1, max: 10_000_000 }),
      currency: 'INR',
      splitWith,
      category: cleanText(input.category || 'group', { field: 'Category', max: 40 })
    });
    return { expense, group: await this.get(groupId) };
  }

  async removeExpense(groupId, expenseId) {
    const { role } = await this.requireMember(groupId);
    const expense = await this.db.getById('group_expenses', expenseId);
    if (!expense || expense.groupId !== groupId) throw new ApiError(404, 'EXPENSE_NOT_FOUND', 'Group expense not found.');
    if (expense.userId !== this.user.id && role !== 'owner') throw new ApiError(403, 'FORBIDDEN', 'You cannot delete this expense.');
    await this.db.remove('group_expenses', expenseId);
    return this.get(groupId);
  }

  settle(group, members, expenses) {
    const balances = new Map(members.map((member) => [member.userId, { userId: member.userId, name: member.name, paid: 0, share: 0, net: 0 }]));
    for (const expense of expenses) {
      const amount = Number(expense.amount) || 0;
      const payer = balances.get(expense.userId);
      if (payer) payer.paid += amount;
      const split = Array.isArray(expense.splitWith) && expense.splitWith.length ? expense.splitWith : members.map((m) => m.userId);
      const share = amount / split.length;
      for (const userId of split) {
        const member = balances.get(userId);
        if (member) member.share += share;
      }
    }
    const rows = [...balances.values()].map((row) => ({ ...row, paid: Math.round(row.paid), share: Math.round(row.share), net: Math.round(row.paid - row.share) }));
    const creditors = rows.filter((row) => row.net > 0).map((row) => ({ ...row })).sort((a, b) => b.net - a.net);
    const debtors = rows.filter((row) => row.net < 0).map((row) => ({ ...row, net: -row.net })).sort((a, b) => b.net - a.net);
    const transfers = [];
    let ci = 0;
    let di = 0;
    let guard = 0;
    while (ci < creditors.length && di < debtors.length && guard < 100) {
      guard += 1;
      const amount = Math.min(creditors[ci].net, debtors[di].net);
      if (amount > 0.5) {
        transfers.push({
          from: debtors[di].userId,
          fromName: debtors[di].name,
          to: creditors[ci].userId,
          toName: creditors[ci].name,
          amount: Math.round(amount)
        });
      }
      creditors[ci].net -= amount;
      debtors[di].net -= amount;
      if (creditors[ci].net < 1) ci += 1;
      if (debtors[di].net < 1) di += 1;
    }
    return {
      balances: rows,
      transfers,
      totalSpent: Math.round(expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0)),
      note: 'Settlement uses equal splits across the selected members. It is a suggestion, not a payment service.'
    };
  }

  async dashboard() {
    const groups = await this.list();
    return {
      groupCount: groups.length,
      owned: groups.filter((group) => group.role === 'owner').length,
      upcoming: groups.filter((group) => group.startDate >= new Date().toISOString().slice(0, 10)).length,
      groups
    };
  }
}

export { VOTE_TYPES, inviteCode };
