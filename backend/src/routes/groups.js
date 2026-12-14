import { GroupService } from '../services/group-service.js';

const service = (ctx) => new GroupService({ db: ctx.dataStore, user: ctx.user, baseDataStore: ctx.baseDataStore });

export function registerGroupRoutes(router) {
  router.get('/api/groups', (ctx) => service(ctx).list(), { auth: true });
  router.get('/api/groups/dashboard', (ctx) => service(ctx).dashboard(), { auth: true });
  router.post('/api/groups', (ctx) => service(ctx).create(ctx.body), { auth: true });
  router.post('/api/groups/join', (ctx) => service(ctx).join(ctx.body.inviteCode), { auth: true });
  router.get('/api/groups/:id', (ctx) => service(ctx).get(ctx.params.id), { auth: true });
  router.patch('/api/groups/:id', (ctx) => service(ctx).update(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/groups/:id', (ctx) => service(ctx).remove(ctx.params.id), { auth: true });
  router.delete('/api/groups/:id/members/:userId', (ctx) => service(ctx).removeMember(ctx.params.id, ctx.params.userId), { auth: true });
  router.post('/api/groups/:id/votes', (ctx) => service(ctx).vote(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/groups/:id/votes/:optionType', (ctx) => service(ctx).clearVote(ctx.params.id, ctx.params.optionType), { auth: true });
  router.get('/api/groups/:id/settlement', async (ctx) => {
    const group = await service(ctx).get(ctx.params.id);
    return { settlement: group.settlement, members: group.members, note: 'Equal-split suggestion only; no payments are processed.' };
  }, { auth: true });
  router.post('/api/groups/:id/expenses', (ctx) => service(ctx).addExpense(ctx.params.id, ctx.body), { auth: true });
  router.delete('/api/groups/:id/expenses/:expenseId', (ctx) => service(ctx).removeExpense(ctx.params.id, ctx.params.expenseId), { auth: true });
}
