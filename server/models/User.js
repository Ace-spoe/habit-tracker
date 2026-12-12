const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
    username : {
        type : String,
        required : true,
        unique : true,
        trim : true 
    },
    email :{
        type : String,
        required : true,
        unique : true,
        lowercase : true,
        trim : true 
    },
    password : {
        type : String,
        required : true
    },
    role : {
        type : String,
        enum : ['user' , 'admin'],
        default : 'user'
    },
    timezone : {
        type : String,
        default : 'UTC',
        trim : true
    },
    reminderSettings : {
      pausedAll : {
        type : Boolean,
        default : false
      },
      quietHours : {
        enabled : {
          type : Boolean,
          default : false
        },
        start : {
          type : String,
          default : '22:00',
          trim : true
        },
        end : {
          type : String,
          default : '07:00',
          trim : true
        }
      }
    },
    profilePicture : {
      url : { type : String },
      public_id : { type : String }
    },
    resetPasswordTokenHash : {
      type : String,
      select : false
    },
    resetPasswordExpiresAt : {
      type : Date,
      select : false
    }

},{timestamps : true})

module.exports = mongoose.model('HabitUser' , userSchema)