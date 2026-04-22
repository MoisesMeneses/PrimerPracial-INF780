import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

describe('Movies E2E', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  const seedMovies = [
    { title: 'Inception', director: 'C. Nolan', genre: 'sci-fi', year: 2010, rating: 8.8 },
    { title: 'Interstellar', director: 'C. Nolan', genre: 'sci-fi', year: 2014, rating: 8.6 },
    { title: 'The Godfather', director: 'F. Coppola', genre: 'drama', year: 1972, rating: 9.2 },
    { title: 'Pulp Fiction', director: 'Q. Tarantino', genre: 'drama', year: 1994, rating: 8.9 },
    { title: 'The Dark Knight', director: 'C. Nolan', genre: 'action', year: 2008, rating: 9.0 },
    { title: 'Toy Story', director: 'J. Lasseter', genre: 'animation', year: 1995, rating: 8.3 },
  ];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        errorHttpStatusCode: 422,
      }),
    );

    await app.init();

    dataSource = moduleFixture.get(DataSource);

    await dataSource.query('DELETE FROM movies');

    for (const movie of seedMovies) {
      await dataSource.query(
        `
        INSERT INTO movies (title, director, genre, year, rating)
        VALUES ($1, $2, $3, $4, $5)
        `,
        [movie.title, movie.director, movie.genre, movie.year, movie.rating],
      );
    }
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM movies');
    await app.close();
  });

  describe('/movies/search (GET)', () => {
    it('D1 - should return all seeded movies', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search')
        .expect(200);

      expect(res.body).toHaveLength(6);

      const titles = res.body.map((movie: any) => movie.title);
      expect(titles).toEqual(
        expect.arrayContaining([
          'Inception',
          'Interstellar',
          'The Godfather',
          'Pulp Fiction',
          'The Dark Knight',
          'Toy Story',
        ]),
      );
    });

    it('D2 - should filter by genre=sci-fi', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=sci-fi')
        .expect(200);

      expect(res.body).toHaveLength(2);

      const titles = res.body.map((movie: any) => movie.title);
      expect(titles).toEqual(
        expect.arrayContaining(['Inception', 'Interstellar']),
      );
    });

    it('D3 - should filter by year=1994', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?year=1994')
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('Pulp Fiction');
    });

    it('D4 - should filter by minRating=9.0', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?minRating=9.0')
        .expect(200);

      expect(res.body).toHaveLength(2);

      const titles = res.body.map((movie: any) => movie.title);
      expect(titles).toEqual(
        expect.arrayContaining(['The Godfather', 'The Dark Knight']),
      );
    });

    it('D5 - should filter by genre=drama and minRating=9.0', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=drama&minRating=9.0')
        .expect(200);

      expect(res.body).toHaveLength(1);
      expect(res.body[0].title).toBe('The Godfather');
    });

    it('D6 - should return empty array for genre=horror', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?genre=horror')
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('D7 - should return empty array for year=2030', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?year=2030')
        .expect(200);

      expect(res.body).toEqual([]);
    });

    it('D8 - should return 422 for invalid year', async () => {
      const res = await request(app.getHttpServer())
        .get('/movies/search?year=invalid')
        .expect(422);

      expect(res.body.message).toBeDefined();
    });
  });
});