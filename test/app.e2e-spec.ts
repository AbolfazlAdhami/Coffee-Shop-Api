process.env.DATABASE_URL ??=
  'postgresql://coffee:coffee@localhost:5432/coffee_shop?schema=public';
process.env.JWT_ACCESS_SECRET ??=
  'test-only-secret-that-is-long-enough-for-local-e2e-tests';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('serves the GraphQL health query', () => {
    return request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ health }' })
      .expect(200)
      .expect(({ body }) => {
        const response = body as { data: { health: string } };
        expect(response.data.health).toBe('ok');
      });
  });

  it('exposes the roadmap feature queries in the GraphQL schema', async () => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ __schema { queryType { fields { name } } } }' })
      .expect(200);
    const names = (
      response.body as {
        data: { __schema: { queryType: { fields: Array<{ name: string }> } } };
      }
    ).data.__schema.queryType.fields.map(({ name }) => name);
    expect(names).toEqual(
      expect.arrayContaining([
        'productsPage',
        'orderHistoryPage',
        'paymentsList',
        'cafeTables',
        'dailySales',
        'monthlyRevenue',
      ]),
    );
  });

  it('rejects unauthenticated access to protected GraphQL fields', () => {
    return request(app.getHttpServer())
      .post('/graphql')
      .send({ query: '{ orderHistory { id } }' })
      .expect(200)
      .expect(({ body }) => {
        const response = body as { errors?: Array<{ message: string }> };
        expect(response.errors?.[0]?.message).toContain('bearer access token');
      });
  });

  afterEach(async () => {
    await app.close();
  });
});
