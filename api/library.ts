import { z } from 'zod'
import type { SQL } from './db.ts'
import { ensure, name, tid, uuid, remove } from './auth.ts'
import type { User } from './auth.ts'
import { defaults } from '../src/model.ts'
import type { List, Room, State, Friend } from '../src/model.ts'

const rule = z
  .object({
    artist: z.string().max(120),
    genre: z.string().max(100),
    tag: name,
    from: z.number().int(),
    to: z.number().int(),
    min: z.number(),
    max: z.number(),
    forgotten: z.boolean(),
    remix: z.boolean(),
  })
  .partial()
const preference = z.object({
  theme: z.enum(['Claro', 'Oscuro', 'OLED']),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  mode: name,
  share: z.boolean(),
  private: z.boolean(),
  clean: z.boolean(),
  studio: z.boolean(),
  density: name,
  size: name,
  blocks: z.array(z.string().max(200)).max(3000),
  notes: z.record(tid, z.string().max(500)),
  tags: z.record(tid, z.string().max(180)),
  volumes: z.record(tid, z.number().min(0).max(1)),
  modes: z.record(
    name,
    z.object({
      genre: z.string().max(80),
      min: z.number().min(0).max(350),
      volume: z.number().min(0).max(1),
    }),
  ),
  discovery: z.number().int().min(0).max(100),
  modules: z.array(name).max(5),
  interests: z.array(name).max(40),
})
const listSchema = z.object({
  id: uuid.optional(),
  rev: z.number().int(),
  ids: z.array(tid).max(2500),
  editor: uuid.nullable(),
  folder: z.string().trim().max(60),
  name,
  visibility: z.enum(['private', 'friends']),
  rule: rule.nullable(),
  expires: z.string().datetime().nullish(),
})
const friendQuery =
  'select case when sender=$1 then receiver else sender end as friend from wave.friends where (sender=$1 or receiver=$1) and accepted'
export async function state(q: SQL, u: User, full = false): Promise<State> {
  const a = [u.id]
  const [profile] = await q('select prefs,rev from wave.accounts where id=$1', a)
  const likes = (await q('select track from wave.likes where account=$1 order by created desc', a)).map(
    (x) => x.track,
  )
  const follows = await q(
    'select id,name,source from wave.follows where account=$1 order by created desc',
    a,
  )
  const lists = (await q(
    `select * from wave.lists where (owner=$1 or editor=$1 or (visibility='friends' and owner in (${friendQuery}))) and (expires is null or expires>now()) order by created desc`,
    a,
  )) as List[]
  const plays = await q(
    'select track,played,seconds,mode from wave.plays where account=$1 order by played desc' +
      (full ? '' : ' limit 1500'),
    a,
  )
  const friends = await q(
    `select id,name,(prefs->>'share'='true' and prefs->>'private'='false') as shared from wave.accounts where id in (${friendQuery}) and not disabled`,
    a,
  )
  for (const f of friends) {
    if (f.shared) {
      const fav = await q(
        "select track,data->>'artist' artist,data->>'genre' genre from wave.likes join wave.tracks on id=track where account=$1 order by created desc limit 200",
        [f.id],
      )
      f.artists = [...new Set(fav.map((x) => x.artist))]
      f.genres = [...new Set(fav.map((x) => x.genre).filter(Boolean))]
      f.ids = fav.map((x) => x.track)
      f.latest = (
        await q('select track from wave.plays where account=$1 order by played desc limit 1', [f.id])
      )[0]?.track
    }
    delete f.shared
  }
  const invites = await q(
    'select id,name from wave.accounts where id in (select sender from wave.friends where receiver=$1 and not accepted)',
    a,
  )
  const sent = (await q('select receiver from wave.friends where sender=$1 and not accepted', a)).map(
    (x) => x.receiver,
  )
  const inbox = await q('select * from wave.inbox where receiver=$1 order by received desc', a)
  const outbox = await q('select * from wave.inbox where sender=$1 order by received desc', a)
  const rooms = (await q(
    'select * from wave.rooms where id in(select room from wave.members where account=$1) and not closed order by created desc',
    a,
  )) as Room[]
  for (const r of rooms)
    r.entries = (await q(
      `select p.id,p.who,p.track,p.position,array(select account from wave.votes where request=p.id) as votes from wave.requests p where room=$1 order by position desc, (select count(*) from wave.votes where request=p.id) desc,p.created`,
      [r.id],
    )) as Room['entries']
  const ids = [
    ...new Set(
      [
        ...likes,
        ...lists.flatMap((l) => l.ids),
        ...inbox.map((i) => i.track),
        ...outbox.map((i) => i.track),
        ...plays.map((p) => p.track),
        ...friends.flatMap((f) => [...(f.ids || []), f.latest]),
        ...rooms.flatMap((r) => r.entries.map((e) => e.track)),
      ].filter(Boolean),
    ),
  ]
  const tracks = (
    await q('select data from wave.tracks where id in (select jsonb_array_elements_text($1::jsonb))', [
      JSON.stringify(ids),
    ])
  ).map((t) => t.data)
  const circles = await q(
    'select c.id,c.name,array(select account from wave.circle_members where circle=c.id) members from wave.circles c where owner=$1 order by created desc',
    a,
  )
  return {
    circles,
    me: u,
    prefs: { ...defaults, ...profile.prefs },
    rev: profile.rev,
    likes,
    follows,
    plays,
    tracks,
    lists,
    invites,
    sent,
    friends: friends as Friend[],
    inbox,
    outbox,
    rooms,
  }
}
export async function stats(q: SQL, id: string, days: number, offset = 0) {
  return q(
    `select date_trunc('day',p.played at time zone 'Europe/Madrid')::date as day, t.data->>'artist' artist,t.data->>'genre' genre,p.track,sum(p.seconds)::int seconds,count(*)::int plays
 from wave.plays p join wave.tracks t on t.id=p.track where p.account=$1 and ($2::int=0 or p.played>=now()-make_interval(days=>($2::int+$3::int))) and p.played<now()-make_interval(days=>$3::int) group by 1,2,3,4 order by day desc,seconds desc`,
    [id, days, offset],
  )
}
export async function action(q: SQL, u: User, key: string, d: any): Promise<any> {
  const uid = u.id
  const isFriend = async (id: string) =>
    ensure(
      (await q(`select friend from (${friendQuery}) f where friend=$2`, [uid, uuid.parse(id)])).length,
      'Se necesita una amistad aceptada',
    )
  const found = async (id: string) => {
    const [r] = await q('select data from wave.tracks where id=$1', [tid.parse(id)])
    ensure(r, 'Pista desconocida', 404)
    return r.data
  }
  switch (key) {
    case 'prefs': {
      const prefs = preference.parse(d.prefs)
      ensure(Object.hasOwn(prefs.modes, prefs.mode), 'Modo incorrecto', 400)
      const row = await q(
        'update wave.accounts set prefs=$1,rev=rev+1,name=$2 where id=$3 and rev=$4 returning rev',
        [JSON.stringify(prefs), name.parse(d.name), uid, z.number().int().parse(d.rev)],
      )
      ensure(row.length, 'Otro dispositivo ha cambiado tus ajustes. Revisa y repite.', 409)
      break
    }
    case 'like': {
      const track = tid.parse(d.id)
      if (z.boolean().parse(d.on)) {
        await found(track)
        await q('insert into wave.likes(account,track) values($1,$2) on conflict do nothing', [
          uid,
          track,
        ])
      } else await q('delete from wave.likes where account=$1 and track=$2', [uid, track])
      break
    }
    case 'follow': {
      const t = await found(d.id)
      ensure(t.artistId, 'Sin identificador de artista', 400)
      await q(
        z.boolean().parse(d.on)
          ? 'insert into wave.follows(account,id,source,name) values($1,$2,$3,$4) on conflict do nothing'
          : 'delete from wave.follows where account=$1 and id=$2 and source=$3',
        [uid, t.artistId, t.source, ...(d.on ? [t.artist] : [])],
      )
      break
    }
    case 'play': {
      const t = await found(d.track),
        [row] = await q('select prefs from wave.accounts where id=$1', [uid])
      if (row.prefs.private) return
      ensure(t.free && (t.source === 'Audius' || t.source === 'YouTube' || t.source === 'iTunes' || (t.source === 'Jamendo' && !!t.licenseUrl)), 'Fuente no apta')
      const seconds = z
        .number()
        .int()
        .min(1)
        .max(Math.max(1, Math.ceil(t.seconds) + 3))
        .parse(d.seconds)
      await q(
        'insert into wave.plays(id,account,track,seconds,mode) values($1,$2,$3,$4,$5) on conflict(id) do update set seconds=greatest(wave.plays.seconds,excluded.seconds) where wave.plays.account=excluded.account and wave.plays.track=excluded.track',
        [uuid.parse(d.id), uid, t.id, seconds, name.parse(d.mode)],
      )
      break
    }
    case 'list': {
      const l = listSchema.parse(d),
        ids = JSON.stringify([...new Set(l.ids)])
      if (l.editor) await isFriendOfOwner()
      async function isFriendOfOwner() {
        if (l.editor !== uid) await isFriend(l.editor!)
      }
      const [count] = await q(
        'select count(*)::int n from wave.tracks where id in(select jsonb_array_elements_text($1::jsonb))',
        [ids],
      )
      ensure(count.n === new Set(l.ids).size, 'Pistas desconocidas', 400)
      const args = [
        l.name,
        l.folder,
        l.visibility,
        ids,
        l.rule ? JSON.stringify(l.rule) : null,
        l.editor,
        l.expires || null,
      ]
      if (!l.id)
        return (
          await q(
            'insert into wave.lists(name,folder,visibility,ids,rule,editor,expires,owner) values($1,$2,$3,$4,$5,$6,$7,$8) returning id',
            [...args, uid],
          )
        )[0]
      const [old] = await q(
        'select * from wave.lists where id=$1 and (owner=$2 or editor=$2) for update',
        [l.id, uid],
      )
      ensure(old)
      ensure(old.rev === l.rev, 'Lista modificada en otro dispositivo. Revisa los cambios.', 409)
      await q('insert into wave.versions(list,rev,ids) values($1,$2,$3)', [
        l.id,
        l.rev,
        JSON.stringify(old.ids),
      ])
      if (old.owner === uid)
        await q(
          'update wave.lists set name=$1,folder=$2,visibility=$3,ids=$4,rule=$5,editor=$6,expires=$7,rev=rev+1 where id=$8',
          [...args, l.id],
        )
      else await q('update wave.lists set ids=$1,rev=rev+1 where id=$2', [ids, l.id])
      break
    }
    case 'delete-list':
      ensure(
        (
          await q('delete from wave.lists where owner=$1 and id=$2 returning id', [
            uid,
            uuid.parse(d.id),
          ])
        ).length,
      )
      break
    case 'friend': {
      const [f] = await q('select id from wave.accounts where code=$1 and id<>$2 and not disabled', [
        name.parse(d.code).toLowerCase(),
        uid,
      ])
      ensure(f, 'Código de amistad incorrecto', 404)
      const r = await q(
        'insert into wave.friends(sender,receiver) values($1,$2) on conflict do nothing returning sender',
        [uid, f.id],
      )
      ensure(r.length, 'Ya existe una relación o solicitud', 409)
      break
    }
    case 'accept':
      ensure(
        (
          await q(
            'update wave.friends set accepted=true where sender=$1 and receiver=$2 returning sender',
            [uuid.parse(d.id), uid],
          )
        ).length,
      )
      break
    case 'unfriend': {
      const id = uuid.parse(d.id)
      await q(
        'delete from wave.friends where (sender=$1 and receiver=$2) or (sender=$2 and receiver=$1)',
        [uid, id],
      )
      await q(
        'delete from wave.circle_members m using wave.circles c where m.circle=c.id and ((c.owner=$1 and m.account=$2) or (c.owner=$2 and m.account=$1))',
        [uid, id],
      )
      await q(
        'update wave.lists set editor=null,rev=rev+1 where (owner=$1 and editor=$2) or (owner=$2 and editor=$1)',
        [uid, id],
      )
      break
    }
    case 'circle': {
      const members = [...new Set(z.array(uuid).min(1).max(25).parse(d.members))]
      for (const id of members) await isFriend(id)
      const [group] = await q('insert into wave.circles(owner,name) values($1,$2) returning id', [
        uid,
        name.parse(d.name),
      ])
      for (const id of members) await q('insert into wave.circle_members values($1,$2)', [group.id, id])
      break
    }
    case 'remove-circle':
      await q('delete from wave.circles where owner=$1 and id=$2', [uid, uuid.parse(d.id)])
      break
    case 'send-circle': {
      const [group] = await q('select id from wave.circles where owner=$1 and id=$2', [
        uid,
        uuid.parse(d.id),
      ])
      ensure(group)
      const members = await q('select account from wave.circle_members where circle=$1', [group.id])
      ensure(members.length, 'Este grupo está vacío', 409)
      for (const m of members)
        await action(q, u, 'send', { id: m.account, note: d.note, track: d.track })
      break
    }
    case 'send':
      await isFriend(d.id)
      await found(d.track)
      await q('insert into wave.inbox(sender,receiver,track,note) values($1,$2,$3,$4)', [
        uid,
        d.id,
        d.track,
        z.string().max(180).parse(d.note),
      ])
      break
    case 'heart':
      await q('update wave.inbox set heart=not heart where receiver=$1 and id=$2', [
        uid,
        uuid.parse(d.id),
      ])
      break
    case 'room': {
      const [r] = await q(
        'insert into wave.rooms(owner,name,cap,genres) values($1,$2,$3,$4) returning id',
        [
          uid,
          name.parse(d.name),
          z.number().int().min(1).max(50).parse(d.cap),
          JSON.stringify(z.array(name).max(30).parse(d.genres)),
        ],
      )
      await q('insert into wave.members values($1,$2)', [r.id, uid])
      return r
    }
    case 'join':
      ensure(
        (
          await q(
            'insert into wave.members(room,account) select id,$1 from wave.rooms where id=$2 and not closed on conflict(room,account) do update set account=excluded.account returning room',
            [uid, uuid.parse(d.id)],
          )
        ).length,
        'Sala inexistente o cerrada',
        404,
      )
      break
    case 'party': {
      const [r] = await q(
        'select * from wave.rooms where id=$1 and not closed and exists(select from wave.members where room=$1 and account=$2) for update',
        [uuid.parse(d.room), uid],
      )
      ensure(r)
      if (d.op === 'add') {
        const t = await found(d.track)
        ensure(
          t.free &&
            t.status !== 'unavailable' &&
            !r.blocked.includes(t.id) &&
            (!r.genres.length ||
              r.genres.some((g: string) => g.toLowerCase() === t.genre.toLowerCase())),
          'Pista no admitida en esta fiesta',
        )
        const [n] = await q('select count(*)::int n from wave.requests where room=$1 and who=$2', [
          r.id,
          uid,
        ])
        ensure(n.n < r.cap, 'Has alcanzado el límite de peticiones', 409)
        ensure(
          (
            await q(
              'insert into wave.requests(room,who,track) values($1,$2,$3) on conflict do nothing returning id',
              [r.id, uid, t.id],
            )
          ).length,
          'La canción ya está en la cola',
          409,
        )
      } else if (d.op === 'close' || d.op === 'leave') {
        if (d.op === 'close') {
          ensure(r.owner === uid)
          await q('update wave.rooms set closed=true where id=$1', [r.id])
        } else {
          ensure(r.owner !== uid)
          await q('delete from wave.members where room=$1 and account=$2', [r.id, uid])
        }
      } else {
        const [entry] = await q('select * from wave.requests where room=$1 and id=$2', [
          r.id,
          uuid.parse(d.id),
        ])
        ensure(entry)
        if (d.op === 'vote')
          await q('insert into wave.votes values($1,$2) on conflict do nothing', [entry.id, uid])
        else {
          ensure(r.owner === uid)
          if (d.op === 'pin')
            await q(
              'update wave.requests set position=(select max(position)+1 from wave.requests where room=$1) where id=$2',
              [r.id, entry.id],
            )
          else {
            ensure(d.op === 'block' || d.op === 'remove')
            if (d.op === 'block')
              await q('update wave.rooms set blocked=$1 where id=$2', [
                JSON.stringify([...r.blocked, entry.track]),
                r.id,
              ])
            await q('delete from wave.requests where id=$1', [entry.id])
          }
        }
      }
      break
    }
    case 'erase':
      ensure(d.email === u.email)
      await remove(q, u)
      break
    default:
      ensure(false, 'Acción desconocida', 404)
  }
}
