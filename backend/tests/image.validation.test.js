process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SECRET_KEY = "test-secret-key";
process.env.SUPABASE_ARTICLE_IMAGE_STORAGE_BUCKET = "article-images";
process.env.SUPABASE_PROFILE_IMAGE_STORAGE_BUCKET = "profile-images";

const { uploadImage } = require("../src/services/storage.service");
const { supabase } = require("../src/config/supabase");

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");

const { processImage, MAX_IMAGE_SIZE } = require("../src/utils/image.util");

describe("processImage (S4)", () => {
    it("rejects an empty or invalid buffer with status 400", async () => {
        for (const buffer of [null, undefined, Buffer.alloc(0), "not a buffer"]) {
            await assert.rejects(
                processImage(buffer, "profile"),
                (error) => {
                    assert.equal(error.statusCode, 400);
                    assert.equal(error.message, "Invalid image file");
                    return true;
                },
            );
        }
    });

    it("rejects a corrupted image with status 400", async () => {
        await assert.rejects(
            processImage(Buffer.from("this is not a valid image"), "profile"),
            (error) => {
                assert.equal(error.statusCode, 400);
                assert.equal(error.message, "Invalid or corrupted image file");
                return true;
            },
        );
    });

    it("rejects unsupported image formats with status 400", async () => {
        const svg = Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>',
        );

        await assert.rejects(
            processImage(svg, "profile"),
            (error) => {
                assert.equal(error.statusCode, 400);
                assert.equal(
                    error.message,
                    "Only JPEG, PNG, and WebP images are allowed",
                );
                return true;
            },
        );
    });

    it("processes a valid PNG image into WebP", async () => {
        const input = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 3,
                background: "#336699",
            },
        })
            .png()
            .toBuffer();

        const result = await processImage(input, "profile");

        assert.equal(result.mimetype, "image/webp");
        assert.equal(result.extension, "webp");
        assert.ok(Buffer.isBuffer(result.buffer));
        assert.ok(result.size <= MAX_IMAGE_SIZE);

        const metadata = await sharp(result.buffer).metadata();
        assert.equal(metadata.format, "webp");
    });

    it("rejects an invalid internal image type as a server error", async () => {
        const input = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 3,
                background: "#336699",
            },
        })
            .png()
            .toBuffer();

        await assert.rejects(
            processImage(input, "invalid"),
            (error) => {
                assert.equal(error.statusCode, undefined);
                assert.equal(error.message, "Invalid image type");
                return true;
            },
        );
    });
});



describe("uploadImage (S4)", () => {
    it("rejects a missing image file with status 400", async () => {
        await assert.rejects(
            uploadImage(null, "profile", "11111111-1111-4111-8111-111111111111"),
            (error) => {
                assert.equal(error.statusCode, 400);
                assert.equal(error.message, "Image file is required");
                return true;
            },
        );
    });

    it("keeps Supabase Storage upload failures as server errors", async (t) => {

        t.mock.method(supabase.storage, "from", () => ({
            upload: async () => ({
                data: null,
                error: { message: "Storage unavailable" },
            }),
        }));

        const input = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 3,
                background: "#336699",
            },
        })
            .png()
            .toBuffer();

        await assert.rejects(
            uploadImage(
                { buffer: input },
                "profile",
                "11111111-1111-4111-8111-111111111111",
            ),
            (error) => {
                assert.equal(error.statusCode, undefined);
                assert.equal(error.message, "Image upload failed: Storage unavailable");
                return true;
            },
        );
    });
});
