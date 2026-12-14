-- Gắn ảnh đại diện cho 3 bài viết mẫu; bài đã có ảnh do admin chọn thì giữ nguyên
UPDATE [dbo].[News] SET [thumbnailUrl] = '/assets/img/news/chon-size-ao-dau.webp'
WHERE [slug] = 'cach-chon-size-ao-dau-chuan-cho-nguoi-viet' AND [thumbnailUrl] IS NULL;

UPDATE [dbo].[News] SET [thumbnailUrl] = '/assets/img/news/bo-suu-tap-2026-27.webp'
WHERE [slug] = 'bo-suu-tap-ao-dau-mua-giai-2026-27-da-cap-ben' AND [thumbnailUrl] IS NULL;

UPDATE [dbo].[News] SET [thumbnailUrl] = '/assets/img/news/doi-tuyen-viet-nam-ao-do.webp'
WHERE [slug] = 'hanh-trinh-30-nam-cua-chiec-ao-do' AND [thumbnailUrl] IS NULL;
