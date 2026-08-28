USE gruma_asset_guardian;

show tables;

select * from brands;

select * from areas;

DESCRIBE assets;

SELECT id, LENGTH('photo_path', 'varchar(191)', 'YES', '', NULL, ''
) AS image_size
FROM assets;