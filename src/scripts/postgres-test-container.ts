import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';

export interface PostgresTestContext {
    container: StartedPostgreSqlContainer;
    host: string;
    port: number;
    username: string;
    password: string;
    database: string;
    uri: string;
}

export async function startPostgresContainer(): Promise<any> {
    try {
        const container = await new PostgreSqlContainer()
            .withDatabase('test')
            .withUsername('test')
            .withPassword('test')
            .start();

        return {
            container,
            host: container.getHost(),
            port: container.getPort(),
            username: container.getUsername(),
            password: container.getPassword(),
            database: container.getDatabase(),
            uri: container.getConnectionUri()
        };
    } catch (error) {
        console.log({ error });

    }
}

export async function stopPostgresContainer(context?: PostgresTestContext): Promise<void> {
    if (context?.container) {
        await context.container.stop();
    }
}
