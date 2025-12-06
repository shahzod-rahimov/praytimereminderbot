const Users = require("../models/Users");
const Regions = require("../models/Regions");
const axios = require("axios");
const { menu, inlineRegionsSettings } = require("../keyboards/keyboards");
const { notifTextBeforeFriday, notifTextOnFriday } = require("../lib");
require("dotenv").config();

const api = process.env.API_BASE_URL;

async function changStep(user, step_name) {
  try {
    let steps = user.step;
    const lastStep = user.step[user.step.length - 1];

    if (step_name == "home") {
      steps = ["home"];
    } else if (lastStep != step_name) steps.push(step_name);
    else return;

    const updatedUser = await Users.findOneAndUpdate(
      { user_id: user.user_id },
      { step: steps },
      { new: true }
    );
  } catch (error) {
    console.log(error);
  }
}

async function checkUser(data) {
  try {
    const chat_id = data.from.id;
    const name = data.from.first_name;
    const user = await Users.findOne({ user_id: chat_id });

    if (user) {
      return user;
    } else {
      let user = await Users.create({
        user_id: chat_id,
        step: "home",
        name,
      });

      return user;
    }
  } catch (error) {
    console.log(error);
  }
}

async function changeRegion(user, region) {
  try {
    await Users.findOneAndUpdate({ user_id: user.user_id }, { region });
  } catch (error) {
    console.log(error);
  }
}

async function changeReminderTime(user, time) {
  try {
    await Users.findOneAndUpdate(
      { user_id: user.user_id },
      { remind_time: +time }
    );
  } catch (error) {
    console.log(error);
  }
}

async function sendPrayTimes(bot, msg, user) {
  try {
    const chat_id = msg.from.id;

    if (user.region) {
      const data = await Regions.findOne({ region_name: user.region });
      bot.sendMessage(chat_id, makeText(data), {
        reply_markup: menu,
        parse_mode: "Html",
      });
    } else {
      bot.sendMessage(chat_id, "Iltimos avval shahringizni kiriting!", {
        reply_markup: inlineRegionsSettings,
      });
    }
  } catch (error) {
    console.log(error);
  }
}

function makeText(data) {
  const date = new Date();
  const months = [
    "yanvar",
    "fevral",
    "mart",
    "aprel",
    "may",
    "iyun",
    "iyul",
    "avgust",
    "sentabr",
    "oktabr",
    "noyabr",
    "dekabr",
  ];

  const weekdays = [
    "Yakshanba",
    "Dushanba",
    "Seshanba",
    "Chorshanba",
    "Payshanba",
    "Juma",
    "Shanba",
  ];

  return `<b>
📍 ${data.region_name}

🗓 Sana: ${weekdays[date.getDay()]} ${date.getDate()}-${
    months[date.getMonth()]
  } ${date.getFullYear()}-yil

🌆 Bomdod: ${data.tong_saharlik}
🌅 Quyosh: ${data.quyosh}
🏙 Peshin: ${data.peshin}
🌁 Asr: ${data.asr}
🌄 Shom: ${data.shom_iftor}
🌃 Xufton: ${data.hufton}

🌅 Saharlik: ${data.tong_saharlik}
🌄 Iftorlik: ${data.shom_iftor}
  </b>`;
}

function toCapitalize(str) {
  return str[0].toUpperCase() + str.slice(1);
}

async function sendPrayTimeOnTime(bot) {
  try {
    const users = await Users.find({ region: { $exists: true } });
    if (users.length === 0) return;

    const regions = await Regions.find({});
    const regionsMap = regions.reduce((acc, region) => {
      acc[region.region_name] = region;
      return acc;
    }, {});

    const date = new Date();
    const currentHour = date.getHours();
    const currentMinute = date.getMinutes();

    users.forEach((user) => {
      const data = regionsMap[user.region];
      if (!data) return;

      const prayerTimes = {
        "Bomdod": data.tong_saharlik,
        "Quyosh": data.quyosh,
        "Peshin": data.peshin,
        "Asr": data.asr,
        "Shom": data.shom_iftor,
        "Xufton": data.hufton,
      };

      for (const [prayer, time] of Object.entries(prayerTimes)) {
        const [hour, minute] = time.split(':').map(Number);

        if (hour === currentHour && minute === currentMinute) {
          let message = '';
          switch (prayer) {
            case 'Bomdod':
              message = `<b>🌆 Bomdod ${time} da kirdi</b>`;
              break;
            case 'Quyosh':
              message = `<b>🌅 Bomdod ${time} da chiqdi</b>`;
              break;
            case 'Peshin':
              message = `<b>🏙 Peshin ${time} da kirdi</b>`;
              break;
            case 'Asr':
              message = `<b>🌁 Asr ${time} da kirdi</b>`;
              break;
            case 'Shom':
              message = `<b>🌄 Shom ${time} da kirdi</b>`;
              break;
            case 'Xufton':
              message = `<b>🌃 Xufton ${time} da kirdi</b>`;
              break;
          }
          bot.sendMessage(user.user_id, message, { parse_mode: "Html" });
          break; // Exit loop once a match is found for the user
        }
      }
    });
  } catch (error) {
    console.log(error);
  }
}

async function sendPrayTimeOnRemindTime(bot) {
  try {
    const users = await Users.find({
      region: { $exists: true },
      remind_time: { $exists: true, $ne: 0 },
    });
    if (users.length === 0) return;

    const regions = await Regions.find({});
    const regionsMap = regions.reduce((acc, region) => {
      acc[region.region_name] = region;
      return acc;
    }, {});

    const date = new Date();
    const currentHour = date.getHours();
    const currentMinute = date.getMinutes();

    users.forEach((user) => {
      const data = regionsMap[user.region];
      if (!data) return;

      const remind_time = user.remind_time;

      const prayerTimes = {
        "Bomdod": data.tong_saharlik,
        "Peshin": data.peshin,
        "Asr": data.asr,
        "Shom": data.shom_iftor,
        "Xufton": data.hufton,
      };

      for (const [prayer, time] of Object.entries(prayerTimes)) {
        const [hour, minute] = time.split(':').map(Number);

        const reminderDate = new Date();
        reminderDate.setHours(hour);
        reminderDate.setMinutes(minute - remind_time);

        const reminderHour = reminderDate.getHours();
        const reminderMinute = reminderDate.getMinutes();

        if (reminderHour === currentHour && reminderMinute === currentMinute) {
          bot.sendMessage(
            user.user_id,
            `<b>${prayer} kirishiga ${remind_time} daqiqa qoldi</b>`,
            { parse_mode: "Html" }
          );
          break; // Exit loop once a match is found for the user
        }
      }
    });
  } catch (error) {
    console.log(error);
  }
}

async function getUser(user_id, bot) {
  try {
    const user = await Users.findOne({ user_id });

    bot.sendMessage(
      user_id,
      `👤 Ismi: ${user.name}\n\n🌏 Shahar: ${
        user.region
      }\n\n🕔 Eslatma vaqti: ${
        user.remind_time ? user.remind_time + " daqiqa oldin" : "O'z vaqtida"
      }.`
    );
  } catch (error) {
    console.log(error);
  }
}

async function sendNotifBeforeFriday(bot) {
  try {
    const users = await Users.find({});

    users.forEach((user) => {
      bot.sendMessage(user.user_id, notifTextBeforeFriday, {
        parse_mode: "Html",
        disable_web_page_preview: true,
      });
    });
  } catch (error) {
    console.log(error);
  }
}

async function sendNotifOnFriday(bot) {
  try {
    const users = await Users.find({});

    users.forEach((user) => {
      bot.sendPhoto(
        user.user_id,
        "https://i.pinimg.com/originals/dc/fc/f8/dcfcf80f8c85f5369e011a35a0ba37a5.jpg",
        {
          caption: notifTextOnFriday,
          parse_mode: "HTML",
        }
      );
    });
  } catch (error) {
    console.log(error);
  }
}

async function getRegions() {
  try {
    return Regions.find({}).select("region_name -_id");
  } catch (error) {
    console.log(error);
  }
}

async function updateRegionsPrayTime(arr) {
  try {
    const regions = await arr;

    regions.forEach(async (region) => {
      const res = await axios.get(`${api}${region.region_name}`);
      const prayTimes = res.data.times;

      await Regions.updateOne({ region_name: region.region_name }, prayTimes);
    });
  } catch (error) {
    console.log(error);
  }
}

module.exports = {
  changStep,
  checkUser,
  changeRegion,
  toCapitalize,
  changeReminderTime,
  sendPrayTimes,
  sendPrayTimeOnTime,
  getUser,
  sendNotifBeforeFriday,
  sendNotifOnFriday,
  getRegions,
  updateRegionsPrayTime,
  sendPrayTimeOnRemindTime,
};
