import Fastify from "fastify";

type Check = () => Promise<unknown>;

interface AppOptions {
    logger?: boolean;
    checks?: Record<string, Check>;
}

export function buildApp({ logger = true, checks = {} }: AppOptions = {} ){
    const app = Fastify({ logger });

    app.register(
        async (api) => {
            // Liveness: the process is up. Never touches dependencies.
            api.get('/health', async () => ({ status: 'ok' }));

            // Readiness: the process can actually serve requests.
            api.get('/ready', async (_request, reply) =>{
                const results: Record<string, 'ok' | 'down'> ={};
                await Promise.all(
                    Object.entries(checks).map(async ([name, check]) => {
                        try {
                            await check();
                            results[name] = 'ok';
                        } catch {
                            results[name] = 'down';
                        }
                    }),
                );
                const ok = Object.values(results).every((r) => r === 'ok');
                return reply.code(ok ? 200 : 503).send({ status: ok ? 'ok' : 'degraded', checks: results });
            });
        },
        { prefix: '/api' },
    );
    return app;
} 