# Pixdrawer Server API

Base path: `/api/v1`

All endpoints require:

```http
Authorization: Bearer <token>
```

## Health

```http
GET /api/v1/health
```

Response:

```json
{
  "version": "0.1.0",
  "capabilities": [
    "photos",
    "videos",
    "analysis",
    "albums",
    "folders",
    "delete"
  ]
}
```

## Photos

```http
GET /api/v1/photos
GET /api/v1/photos?folder_path=/camera-roll-imports
```

Returns remote photo records using the snake_case contract expected by Pixdrawer iOS.

Upload:

```http
POST /api/v1/photos
Content-Type: multipart/form-data
```

Parts:

- `metadata`: JSON metadata from Pixdrawer.
- `file`: original photo or video bytes.

Download:

```http
GET /api/v1/photos/:id/file
```

Delete:

```http
DELETE /api/v1/photos/:id
```

## Analysis

```http
GET /api/v1/photos/:id/analysis
PUT /api/v1/photos/:id/analysis
```

Analysis is optional. Missing analysis returns `404`, which Pixdrawer treats as "not analyzed yet".

## Folders

```http
GET /api/v1/folders
POST /api/v1/folders
```

Create body:

```json
{
  "path": "/camera-roll-imports"
}
```

Folders are virtual Pixdrawer folders, not arbitrary host filesystem browsing.

## Albums

```http
GET /api/v1/albums
POST /api/v1/albums
```

Create body:

```json
{
  "name": "Beach Trip",
  "photo_ids": ["remote-id-1", "remote-id-2"]
}
```
