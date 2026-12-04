import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';

describe('My SNS API with PostgreSQL', () => {
  let app: NestExpressApplication;
  const suffix = randomUUID().slice(0, 8);
  const accounts = ['author', 'reader'].map((role) => ({
    email: role + suffix + '@example.test',
    nickname: role + suffix,
    password: 'test-password-2026',
  }));

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>({
      logger: false,
    });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (!app) return;
    try {
      await app.get(PrismaService).user.deleteMany({
        where: { email: { in: accounts.map((account) => account.email) } },
      });
    } finally {
      await app.close();
    }
  });

  it('handles sessions, image posts, comments, follows and ownership', async () => {
    const server = app.getHttpServer();
    const author = request.agent(server);
    const reader = request.agent(server);
    await request(server)
      .get('/health')
      .expect(200, { status: 'ok', database: 'up' });
    await request(server).get('/posts/feed').expect(401);

    for (const [index, agent] of [author, reader].entries()) {
      const { email, password } = accounts[index];
      await agent.post('/auth/signup').send(accounts[index]).expect(201);
      await agent
        .post('/auth/login')
        .send({ email, password })
        .expect(200)
        .expect('set-cookie', /HttpOnly/);
      await agent.get('/user/me').expect(200);
    }
    await author.post('/auth/signup').send(accounts[0]).expect(409);
    await author
      .post('/posts')
      .set('Sec-Fetch-Site', 'cross-site')
      .send({ content: 'cross-site' })
      .expect(403);
    await author.post('/posts').send({ content: ' ' }).expect(400);
    await author
      .post('/posts')
      .attach('image', Buffer.from('invalid'), 'invalid.png')
      .expect(400);

    const png = await sharp({
      create: { width: 16, height: 16, channels: 3, background: '#4338ca' },
    })
      .png()
      .toBuffer();
    const result = await author
      .post('/posts')
      .field('content', 'first post')
      .attach('image', png, 'image.png')
      .expect(201);
    const post = result.body as { id: string; imageUrl: string };
    const path = '/posts/' + post.id;
    await request(server)
      .get(post.imageUrl.replace(/^\/api/, ''))
      .expect('Content-Type', /image\/webp/)
      .expect(200);
    await request(server)
      .get('/posts')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toEqual(
          expect.arrayContaining([expect.objectContaining({ id: post.id })]),
        );
      });
    await author.get('/posts?limit=51').expect(400);
    await reader.patch(path).send({ content: 'forbidden' }).expect(403);
    await author.patch(path).send({ content: 'edited post' }).expect(200);
    await reader.get('/posts/feed').expect(200, []);

    const profile = '/profiles/' + accounts[0].nickname;
    await reader.post(profile + '/follow').expect(204);
    await reader.post(profile + '/follow').expect(204);
    await reader
      .get(profile)
      .expect(200)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          isFollowing: true,
          _count: { followers: 1 },
        });
        expect(body).not.toHaveProperty('email');
      });
    await reader
      .get('/posts/feed')
      .expect(200)
      .expect(({ body }) => {
        expect(body).toEqual([
          expect.objectContaining({ id: post.id, content: 'edited post' }),
        ]);
      });

    const comment = await reader
      .post(path + '/comments')
      .send({ content: 'a comment' })
      .expect(201);
    const commentPath = '/comments/' + (comment.body as { id: string }).id;
    await author.delete(commentPath).expect(403);
    await reader.delete(commentPath).expect(204);
    await reader
      .post(path + '/comments')
      .send({ content: 'cascade check' })
      .expect(201);
    await reader.delete(profile + '/follow').expect(204);
    await reader.get('/posts/feed').expect(200, []);
    await author.delete(path).expect(204);
    await request(server)
      .get(path + '/image')
      .expect(404);
    await request(server)
      .get(path + '/comments')
      .expect(404);
    await reader.post('/auth/logout').expect(204);
    await reader.get('/user/me').expect(401);
  });
});
