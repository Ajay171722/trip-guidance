const test = require('node:test');
const assert = require('node:assert/strict');
const { searchCommonsImage } = require('../services/imageSearch');

test('image search selects a relevant still image and caches the result', async () => {
  const query = `Meiji Jingu Shrine, Tokyo, Japan ${Date.now()}`;
  const expectedUrl = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/meiji-shrine.jpg';
  let requests = 0;
  const fetcher = async (url, options) => {
    requests += 1;
    assert.match(url, /commons\.wikimedia\.org\/w\/api\.php/);
    assert.match(options.headers['User-Agent'], /TRIP-Guidance/);
    const params = new URL(url).searchParams;
    assert.equal(params.get('gsrsearch'), query);
    return {
      ok: true,
      async json() {
        return {
          query: {
            pages: {
              1: {
                title: 'File:Meiji Jingu Stadium aerial view.jpg',
                imageinfo: [{
                  mime: 'image/jpeg',
                  thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/stadium.jpg',
                  extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } }
                }]
              },
              2: {
                title: 'File:Meiji Jingu Shrine Tokyo Japan.jpg',
                imageinfo: [{
                  mime: 'image/jpeg',
                  thumburl: expectedUrl,
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Meiji_Jingu_Shrine_Tokyo_Japan.jpg',
                  extmetadata: {
                    Artist: { value: '<a href="https://example.test/artist">Photographer</a>' },
                    LicenseShortName: { value: 'CC BY-SA 4.0' }
                  }
                }]
              },
              3: {
                title: 'File:Meiji Jingu Shrine video.webm',
                imageinfo: [{ mime: 'video/webm', thumburl: 'https://thumb.wikimedia.org/video.webm' }]
              }
            }
          }
        };
      }
    };
  };

  const first = await searchCommonsImage(query, fetcher);
  assert.equal(first.imageUrl, expectedUrl);
  assert.equal(first.imageMetadata.attribution, 'Photographer');
  assert.equal(first.imageMetadata.license, 'CC BY-SA 4.0');
  assert.equal(first.imageGallery.length, 0);
  assert.deepEqual(await searchCommonsImage(query, fetcher), first);
  assert.equal(requests, 1);
});

test('image search returns null when no relevant still image is available', async () => {
  const query = `Unlisted shrine ${Date.now()}`;
  const fetcher = async () => ({
    ok: true,
    async json() {
      return {
        query: {
          pages: {
            1: {
              title: 'File:Unrelated landscape.jpg',
              imageinfo: [{ mime: 'image/jpeg', thumburl: 'https://thumb.wikimedia.org/unrelated.jpg' }]
            }
          }
        }
      };
    }
  });

  assert.equal(await searchCommonsImage(query, fetcher), null);
});
