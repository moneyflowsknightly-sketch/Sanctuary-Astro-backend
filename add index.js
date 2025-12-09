const express = require('express');
const cors = require('cors');
const sweph = require('sweph');

sweph.set_ephe_path(__dirname + '/ephe');

const app = express();
app.use(cors());
app.use(express.json());

function formatPosition(deg) {
  const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  const signIndex = Math.floor(deg / 30);
  const signDegree = Math.floor(deg % 30);
  const minutes = Math.round((deg - Math.floor(deg)) * 60);
  return `${signDegree}degrees${minutes}' ${signs[signIndex]}`;
}

app.post('/calculate-chart', async (req, res) => {
  try {
    const { year, month, day, hour, minute = 0, lat, lon, hsys = 'P' } = req.body;
    const jd = sweph.julday(year, month, day, hour + minute / 60, sweph.SE_GREG_CAL);

    const planets = {};
    const planetList = {
      sun: sweph.SE_SUN, moon: sweph.SE_MOON, mercury: sweph.SE_MERCURY, venus: sweph.SE_VENUS,
      mars: sweph.SE_MARS, jupiter: sweph.SE_JUPITER, saturn: sweph.SE_SATURN,
      uranus: sweph.SE_URANUS, neptune: sweph.SE_NEPTUNE, pluto: sweph.SE_PLUTO,
      trueNode: sweph.SE_TRUE_NODE, chiron: sweph.SE_CHIRON, lilith: sweph.SE_MEAN_APOG
    };

    for (const [name, id] of Object.entries(planetList)) {
      const result = await new Promise((resolve, reject) => {
        sweph.calc_ut(jd, id, sweph.SEFLG_SWIEPH | sweph.SEFLG_SPEED, (result) => {
          if (result.error) reject(result.error);
          else resolve(result);
        });
      });
      planets[name] = {
        longitude: result.longitude,
        formatted: formatPosition(result.longitude),
        speed: result.longitudeSpeed
      };
    }

    const houses = await new Promise((resolve, reject) => {
      sweph.houses(jd, lat, lon, hsys.charCodeAt(0), (houses, ascmc) => {
        resolve({ houses, ascmc });
      });
    });

    const angles = {
      ascendant: { longitude: houses.ascmc[0], formatted: formatPosition(houses.ascmc[0]) },
      mc: { longitude: houses.ascmc[1], formatted: formatPosition(houses.ascmc[1]) }
    };

    res.json({
      success: true,
      planets,
      houses: houses.houses.map(h => ({ longitude: h, formatted: formatPosition(h) })),
      angles,
      houseSystem: hsys === 'P' ? 'Placidus' : hsys
    });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Sanctuary astro backend live on port ${port}`));
