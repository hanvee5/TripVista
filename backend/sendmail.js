var nodemailer = require('nodemailer'); 

var sender=nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user:process.env.EMAIL_USER,
        pass:process.env.EMAIL_PASS
    }
});

var composemail={
    from:process.env.EMAIL_USER,
    to:'hariini4356@gmail.com',
    subject:'Test Email from Node.js',
    text:'Hello, this is a test email sent from a Node.js application using Nodemailer.',
    html:'<h1>Hello</h1><p>This is a test email sent from a Node.js application using Nodemailer.</p>'
};

sender.sendMail(composemail,function(error,info ){
    if(error){
        console.log(error);
    }
    else{
        console.log('Email successfully '+info.response);
    }
});