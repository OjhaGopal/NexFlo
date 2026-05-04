import {PrismaClient} from "@prisma/client";
import { Kafka } from "kafkajs";

const client = new PrismaClient();

const TOPIC_NAME = "nexflo-outbox";

const kafka = new Kafka({
    clientId: "nexflo-processer",
    brokers: ["localhost:9092"],
});

async function main() {
    const producer = kafka.producer();
    await producer.connect();

    while (true) {
        const pendingRows = await client.nexflowoutbox.findMany({
            where: {},
            take: 10,
        });

        if (pendingRows.length === 0) {
            await new Promise((r) => setTimeout(r, 500));
            continue;
        }

        await producer.send({
            topic: TOPIC_NAME,
            messages: pendingRows.map((r: { nexflowrunId: string }) => ({
                value: JSON.stringify(r.nexflowrunId),
            })),
        });

        await client.nexflowoutbox.deleteMany({
            where: {
                id: { in: pendingRows.map((r: { id: string }) => r.id) },
            },
        });
    }
}

main();
